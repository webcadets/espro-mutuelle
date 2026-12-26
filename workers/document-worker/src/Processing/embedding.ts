
import OpenAI from "openai";
import { config } from "../config.js";

const cloudflare = new OpenAI({
  apiKey: config.cloudflareApiToken,
  timeout: 60000,
  maxRetries: 1,
  baseURL: `https://api.cloudflare.com/client/v4/accounts/${config.cloudflareAccountId}/ai/v1`,
});

const EXPECTED_DIMENSIONS = 1024;

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  tokenCount: number;
}

export async function generateEmbedding(
  text: string,
): Promise<EmbeddingResult> {
  const normalizedText = text.trim();

  if (!normalizedText) {
    throw new Error("Impossible de générer un embedding pour un texte vide.");
  }

  const response = await cloudflare.embeddings.create({
    model: config.cloudflareEmbeddingModel,
    input: normalizedText,
    encoding_format: "float",
  });

  if (response.data.length !== 1 || response.data[0]?.index !== 0) {
    throw new Error("Réponse vectorielle individuelle invalide.");
  }
  const result = response.data[0];

  if (!result || !Array.isArray(result.embedding) || result.embedding.length !== EXPECTED_DIMENSIONS || !result.embedding.every(Number.isFinite) || !result.embedding.some(n => n !== 0)) {
    throw new Error(
      `L'embedding retourné ne possède pas les ${EXPECTED_DIMENSIONS} dimensions attendues.`,
    );
  }

  return {
    embedding: result.embedding,
    model: response.model,
    tokenCount: response.usage?.prompt_tokens ?? 0,
  };
}

export async function generateEmbeddings(
  texts: string[],
): Promise<EmbeddingResult[]> {
  const results: EmbeddingResult[] = [];

  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50);
    const normalizedBatch = batch.map((text) => text.trim());

    if (normalizedBatch.some((text) => !text)) {
      throw new Error("Le lot contient au moins un texte vide.");
    }

    const response = await cloudflare.embeddings.create({
      model: config.cloudflareEmbeddingModel,
      input: normalizedBatch,
      encoding_format: "float",
    });

    if (response.data.length !== batch.length) {
      throw new Error("Le nombre d'embeddings retournés est incorrect.");
    }

    const ordered = [...response.data].sort((a,b) => a.index - b.index);
    if (ordered.some((item,i) => item.index !== i)) throw new Error("Ordre des embeddings invalide.");
    const batchResults: EmbeddingResult[] = ordered.map((item) => {
      if (!Array.isArray(item.embedding) || item.embedding.length !== EXPECTED_DIMENSIONS || !item.embedding.every(Number.isFinite) || !item.embedding.some(n => n !== 0)) {
        throw new Error(
          `Un embedding ne possède pas les ${EXPECTED_DIMENSIONS} dimensions attendues.`,
        );
      }

      return {
        embedding: item.embedding,
        model: response.model,
        tokenCount: 0,
      };
    });

    const totalTokens = response.usage?.prompt_tokens ?? 0;
    const tokensPerItem = Math.ceil(totalTokens / batch.length);

    for (const result of batchResults) {
      result.tokenCount = tokensPerItem;
      results.push(result);
    }
  }

  return results;
}
