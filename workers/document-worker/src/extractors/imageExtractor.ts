
import { createWorker } from "tesseract.js";
import sharp from "sharp";

export interface ImageExtractionResult {
  text: string;
  metadata: {
    format: string;
    width: number;
    height: number;
    language: string;
  };
}

export async function extractImage(
  buffer: Buffer
): Promise<ImageExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier image est vide.");
  }

  const image = sharp(buffer);
  const imageMetadata = await image.metadata();

  if (!imageMetadata.width || !imageMetadata.height) {
    throw new Error("Impossible de lire les dimensions de l'image.");
  }

  const processedImage = await image
    .rotate()
    .resize({
      width: 2500,
      height: 2500,
      fit: "inside",
      withoutEnlargement: false
    })
    .greyscale()
    .normalize()
    .sharpen()
    .png()
    .toBuffer();

  const worker = await createWorker("fra+eng");

  try {
    const result = await worker.recognize(processedImage);
    const text = result.data.text?.trim() ?? "";

    if (!text) {
      throw new Error("Aucun texte détecté dans l'image.");
    }

    return {
      text,
      metadata: {
        format: imageMetadata.format ?? "inconnu",
        width: imageMetadata.width,
        height: imageMetadata.height,
        language: "fra+eng"
      }
    };
  } finally {
    await worker.terminate();
  }
}
