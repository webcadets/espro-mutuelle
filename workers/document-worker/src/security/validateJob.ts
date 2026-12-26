import type { SupabaseClient } from "@supabase/supabase-js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type IngestionJob = {
  id: string;
  document_id: string;
  mutuelle_id: string;
  status: string;
  attempts: number;
};

type PublishedDocument = {
  id: string;
  mutuelle_id: string;
  status: string;
  file_path: string;
  file_type: string | null;
};

export type JobValidation =
  | {
      ok: true;
      job: IngestionJob;
      document: PublishedDocument;
    }
  | {
      ok: false;
      statusCode: 400 | 404 | 409 | 422;
      error: string;
    };

/**
 * Vérification en lecture seule.
 * Cette étape ne réserve pas la tâche et ne modifie aucune ligne.
 * La prise de verrou et le passage à "processing" seront ajoutés
 * avec le pipeline complet pour éviter de bloquer une tâche prématurément.
 */
export async function validateJob(
  supabase: SupabaseClient,
  jobId: string,
): Promise<JobValidation> {
  if (!UUID_PATTERN.test(jobId)) {
    return {
      ok: false,
      statusCode: 400,
      error: "Le job_id doit être un UUID valide.",
    };
  }

  const { data: job, error: jobError } = await supabase
    .from("document_ingestion_jobs")
    .select("id, document_id, mutuelle_id, status, attempts")
    .eq("id", jobId)
    .maybeSingle();

  if (jobError) {
    throw new Error(`Lecture de la tâche impossible : ${jobError.message}`);
  }

  if (!job) {
    return {
      ok: false,
      statusCode: 404,
      error: "Tâche d'indexation introuvable.",
    };
  }

  if (job.status !== "pending") {
    return {
      ok: false,
      statusCode: 409,
      error: `La tâche ne peut pas être traitée : statut actuel "${job.status}".`,
    };
  }

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .select("id, mutuelle_id, status, file_path, file_type")
    .eq("id", job.document_id)
    .maybeSingle();

  if (documentError) {
    throw new Error(`Lecture du document impossible : ${documentError.message}`);
  }

  if (!document) {
    return {
      ok: false,
      statusCode: 404,
      error: "Document associé à la tâche introuvable.",
    };
  }

  // Double vérification : le document doit correspondre à la mutuelle
  // enregistrée dans la tâche. On ne fait confiance à aucune valeur client.
  if (document.mutuelle_id !== job.mutuelle_id) {
    return {
      ok: false,
      statusCode: 422,
      error: "Incohérence entre la mutuelle de la tâche et celle du document.",
    };
  }

  if (document.status !== "published") {
    return {
      ok: false,
      statusCode: 422,
      error: "Seuls les documents publiés peuvent être indexés.",
    };
  }

  if (!document.file_path?.trim()) {
    return {
      ok: false,
      statusCode: 422,
      error: "Le chemin du fichier dans Storage est absent.",
    };
  }

  return {
    ok: true,
    job: job as IngestionJob,
    document: document as PublishedDocument,
  };
}
