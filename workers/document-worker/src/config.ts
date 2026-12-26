import "dotenv/config";
function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }

  return value;
}

const portValue = Number(process.env.PORT || 3001);

if (!Number.isInteger(portValue) || portValue <= 0) {
  throw new Error("PORT invalide");
}

export const config = {
  port: portValue,
  indexingEnabled: process.env.RAG_INDEXING_ENABLED === "true",
  pollIntervalMs: 15000,
  maxFileBytes: 25 * 1024 * 1024,
  maxChunks: 1000,
  workerSharedSecret: requiredEnv("WORKER_SHARED_SECRET"),
  supabaseUrl: requiredEnv("SUPABASE_URL"),
  supabaseServiceRoleKey: requiredEnv("SUPABASE_SERVICE_ROLE_KEY"),

  cloudflareAccountId: requiredEnv("CLOUDFLARE_ACCOUNT_ID"),
  cloudflareApiToken: requiredEnv("CLOUDFLARE_API_TOKEN"),

  cloudflareEmbeddingModel:
    process.env.CLOUDFLARE_EMBEDDING_MODEL?.trim() ||
    "@cf/baai/bge-m3",

  cloudflareChatModel:
    process.env.CLOUDFLARE_CHAT_MODEL?.trim() ||
    "@cf/zai-org/glm-4.7-flash",
};