import { PDFParse } from "pdf-parse";
import { extractImage } from "./imageExtractor.js";

export interface ExtractionResult {
  text: string;
  pageCount: number;
  metadata?: Record<string, unknown>;
}

export async function extractPdf(buffer: Buffer): Promise<ExtractionResult> {
  if (!buffer || buffer.length === 0) throw new Error("Le fichier PDF est vide.");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const info = await parser.getInfo();
    const pageCount = result.total;
    const extractedPages: string[] = [];
    const ocrPages: number[] = [];
    for (let number = 1; number <= pageCount; number++) {
      const direct = result.pages.find(page => page.num === number)?.text?.trim() ?? "";
      let text = direct;
      if (!direct) {
        const screenshots = await parser.getScreenshot({
          partial: [number], scale: 1.5, imageBuffer: true, imageDataUrl: false
        });
        const page = screenshots.pages.find(item => item.pageNumber === number);
        if (!page?.data) throw new Error("Image de page PDF indisponible.");
        text = (await extractImage(Buffer.from(page.data))).text.trim();
        if (!text) throw new Error("Aucun texte détecté sur une page PDF.");
        ocrPages.push(number);
      }
      extractedPages.push(`PAGE ${number}\n${text}`);
    }
    if (!extractedPages.length) throw new Error("Aucun texte détecté dans le PDF.");
    return {
      text: extractedPages.join("\n\n"),
      pageCount,
      metadata: {
        ...(info.info ?? {}),
        extractionMethod: ocrPages.length === 0 ? "text" : ocrPages.length === pageCount ? "OCR" : "mixed",
        ocrPages,
        ...(ocrPages.length ? {ocrLanguage: "fra+eng"} : {})
      }
    };
  } finally {
    await parser.destroy();
  }
}
