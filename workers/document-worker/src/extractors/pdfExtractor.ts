
import { PDFParse } from "pdf-parse";
import { extractImage } from "./imageExtractor.js";

export interface ExtractionResult {
  text: string;
  pageCount: number;
  metadata?: Record<string, unknown>;
}

export async function extractPdf(
  buffer: Buffer
): Promise<ExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier PDF est vide.");
  }

  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    const info = await parser.getInfo();

    const directText = result.text?.trim() ?? "";
    const pageCount = result.total;

    // PDF contenant déjà du texte exploitable
    if (directText.replace(/--\s*\d+\s+of\s+\d+\s*--/g, "").trim().length > 30) {
      return {
        text: directText,
        pageCount,
        metadata: info.info ?? {}
      };
    }

    // PDF scanné : conversion des pages en images
    const screenshots = await parser.getScreenshot({
      scale: 1.5,
      imageBuffer: true,
      imageDataUrl: false
    });

    const extractedPages: string[] = [];

    for (const page of screenshots.pages) {
      if (!page.data) continue;

      const imageBuffer = Buffer.from(page.data);

      const imageResult = await extractImage(imageBuffer);

      extractedPages.push(
        `PAGE ${page.pageNumber}\n${imageResult.text}`
      );
    }

    const ocrText = extractedPages.join("\n\n").trim();

    if (!ocrText) {
      throw new Error(
        "Aucun texte détecté dans le PDF, même après OCR."
      );
    }

    return {
      text: ocrText,
      pageCount,
      metadata: {
        ...(info.info ?? {}),
        extractionMethod: "OCR",
        ocrLanguage: "fra+eng"
      }
    };
  } finally {
    await parser.destroy();
  }
}
