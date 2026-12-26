import Fastify from "fastify";
import { timingSafeEqual } from "node:crypto";
import { config } from "./config.js";
import { processDocument } from "./jobs/processDocument.js";

const app = Fastify({
  logger: { redact: ["req.headers.authorization", "req.headers.x-worker-secret"] },
  bodyLimit: 1024 * 16,
});

function isAuthorized(suppliedSecret: string | string[] | undefined): boolean {
  if (typeof suppliedSecret !== "string") return false;

  const expected = Buffer.from(config.workerSharedSecret, "utf8");
  const supplied = Buffer.from(suppliedSecret, "utf8");

  if (expected.length !== supplied.length) return false;
  return timingSafeEqual(expected, supplied);
}

app.get("/health", async () => ({
  ok: true,
  service: "espro-document-worker",
}));

app.post<{ Body: { job_id?: unknown } }>(
  "/jobs/process-document",
  async (request, reply) => {
    if (!isAuthorized(request.headers["x-worker-secret"])) {
      return reply.code(401).send({ error: "Unauthorized" });
    }

    const jobId = request.body?.job_id;
    if (typeof jobId !== "string" || !jobId.trim()) {
      return reply.code(400).send({ error: "job_id requis." });
    }

    try {
      const result = await processDocument(jobId.trim());
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      request.log.error(
        { err: error },
        "Erreur pendant la validation de la tâche documentaire",
      );
      return reply.code(500).send({
        error: "Erreur interne pendant la validation de la tâche.",
      });
    }
  },
);

await app.listen({ host: process.env.WORKER_HOST || "127.0.0.1", port: config.port });

let stopping = false;
let timer: ReturnType<typeof setTimeout> | undefined;
async function poll() {
  if (stopping) return;
  try {
    const result = await processDocument();
    if (result.statusCode >= 400) app.log.warn({ status: result.statusCode }, "Échec d’une tâche");
  } catch {
    app.log.error("File d’indexation indisponible");
  } finally {
    if (!stopping) timer = setTimeout(poll, config.pollIntervalMs);
  }
}
if (config.indexingEnabled) timer = setTimeout(poll, config.pollIntervalMs);
async function stop() {
  stopping = true;
  if (timer) clearTimeout(timer);
  await app.close();
}
process.once("SIGTERM", () => void stop());
process.once("SIGINT", () => void stop());
