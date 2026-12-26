
import mammoth from "mammoth";

export interface WordExtractionResult {
  text: string;
  metadata?: Record<string, unknown>;
}

export async function extractWord(
  buffer: Buffer
): Promise<WordExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier Word est vide.");
  }

  const result = await mammoth.extractRawText({ buffer });

  const text = result.value?.trim() ?? "";

  if (!text) {
    throw new Error("Aucun texte détecté dans le document Word.");
  }

  return {
    text,
    metadata: {
      warnings: result.messages
    }
  };
}
