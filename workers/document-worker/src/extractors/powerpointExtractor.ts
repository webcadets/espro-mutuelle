
import { parseOffice } from "officeparser";

export interface PowerPointExtractionResult {
  text: string;
  metadata: {
    format: string;
    characterCount: number;
  };
}

export async function extractPowerPoint(
  buffer: Buffer,
  fileName: string
): Promise<PowerPointExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier PowerPoint est vide.");
  }

  const extension = fileName.split(".").pop()?.toLowerCase();

  if (extension !== "pptx") {
    throw new Error(
      "Ce module traite uniquement les fichiers .pptx."
    );
  }

  const ast = await parseOffice(buffer);
  const text = (await ast.to("text")).value.trim();

  if (!text) {
    throw new Error(
      "Aucun texte détecté dans la présentation PowerPoint."
    );
  }

  return {
    text,
    metadata: {
      format: "pptx",
      characterCount: text.length
    }
  };
}
