import { createHash } from "node:crypto";
import { supabaseAdmin } from "../supabase.js";
import { config } from "../config.js";
import { extractDocument } from "../extractors/documentExtractor.js";
import { chunkDocument } from "../Processing/chunker.js";
import { generateEmbeddings } from "../Processing/embedding.js";

type Claim = {
  job_id: string; document_id: string; mutuelle_id: string;
  file_path: string; file_size: number | null; lease_token: string;
};

export async function processDocument(jobId: string | null = null) {
  if (!config.indexingEnabled) {
    return {statusCode: 503, body: {error: "Indexation désactivée. Autorisation du transfert IA requise."}};
  }
  if (jobId !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobId)) {
    return {statusCode: 400, body: {error: "job_id invalide."}};
  }
  const {data, error} = await supabaseAdmin.rpc("rag_claim_job", {p_job_id: jobId});
  if (error) throw new Error("Réservation de tâche impossible.");
  if (!data) return {statusCode: jobId ? 409 : 200, body: {message: "Aucune tâche disponible."}};
  const job = data as Claim;
  let stage = "validation";
  try {
    if (!job.file_path.startsWith(job.mutuelle_id + "/")) throw new Error("tenant path");
    if (job.file_size !== null && job.file_size > config.maxFileBytes) throw new Error("size limit");
    stage = "téléchargement";
    const {data: file, error: downloadError} = await supabaseAdmin.storage.from("mutuelle-docs").download(job.file_path);
    if (downloadError || !file || file.size === 0 || file.size > config.maxFileBytes) throw new Error("download");
    const buffer = Buffer.from(await file.arrayBuffer());
    const checksum = createHash("sha256").update(buffer).digest("hex");
    stage = "extraction";
    const extraction = await extractDocument(buffer, job.file_path.split("/").pop() || "document", file.type);
    stage = "découpage";
    const chunks = chunkDocument(extraction.text);
    if (!chunks.length || chunks.length > config.maxChunks) throw new Error("chunk limit");
    stage = "vectorisation";
    const embeddings = await generateEmbeddings(chunks.map(c => c.content));
    if (embeddings.length !== chunks.length) throw new Error("embedding count");
    const payload = chunks.map((c,i) => ({
      index: c.index, content: c.content, embedding: embeddings[i].embedding,
      metadata: {chunk_index: c.index, embedding_model: config.cloudflareEmbeddingModel,
        char_count: c.charCount, token_estimate: c.tokenEstimate}
    }));
    stage = "enregistrement";
    const {data: finished, error: finishError} = await supabaseAdmin.rpc("rag_finish_job", {
      p_job_id: job.job_id, p_lease_token: job.lease_token, p_checksum: checksum, p_chunks: payload
    });
    if (finishError || finished !== true) throw new Error("lease or persistence");
    return {statusCode: 200, body: {message: "Indexation terminée.", job_id: job.job_id, document_id: job.document_id, fragments: chunks.length}};
  } catch {
    // Never persist provider payloads, document contents or credentials in logs.
    const message = "Échec à l’étape : " + stage;
    const {error: failError} = await supabaseAdmin.rpc("rag_fail_job", {p_job_id: job.job_id, p_lease_token: job.lease_token, p_error: message});
    if (failError) throw new Error("Échec du traitement; expiration du verrou prévue.");
    return {statusCode: 422, body: {error: message, job_id: job.job_id}};
  }
}
