import { PDFParse } from "pdf-parse";
import sharp from "sharp";
import { extractImage } from "./imageExtractor.js";

export interface ExtractionResult {
  text: string;
  pageCount: number;
  metadata?: Record<string, unknown>;
}

const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

async function optionalOcr(buffer: Buffer): Promise<string> {
  try {
    return (await extractImage(buffer)).text.trim();
  } catch (error) {
    if (error instanceof Error && error.message === "Aucun texte détecté dans l'image.") return "";
    throw error;
  }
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
    const blankPages: number[] = [];
    let hasDirect = false;
    for (let number = 1; number <= pageCount; number++) {
      const direct = result.pages.find(page => page.num === number)?.text?.trim() ?? "";
      let text = direct;
      if (direct) {
        hasDirect = true;
        const images = await parser.getImage({ partial: [number], imageBuffer: true, imageDataUrl: false, imageThreshold: 0 });
        for (const page of images.pages) {
          for (const image of page.images) {
            if (!image.data?.length) continue;
            const recognized = await optionalOcr(Buffer.from(image.data));
            if (!recognized) continue;
            if (!ocrPages.includes(number)) ocrPages.push(number);
            const extra = recognized.split(/\r?\n/).map(line => line.trim()).filter(line => line && !normalize(text).includes(normalize(line)));
            if (extra.length) text += "\n" + extra.join("\n");
          }
        }
      } else {
        const screenshots = await parser.getScreenshot({
          partial: [number], scale: 1.5, imageBuffer: true, imageDataUrl: false
        });
        const page = screenshots.pages.find(item => item.pageNumber === number);
        if (!page?.data) throw new Error("Image de page PDF indisponible.");
        const image = Buffer.from(page.data);
        const stats = await sharp(image).flatten({ background: "#ffffff" }).greyscale().stats();
        if (stats.channels[0]?.min === 255) {
          blankPages.push(number);
          continue;
        }
        text = await optionalOcr(image);
        if (!text) throw new Error("Aucun texte détecté sur une page PDF non blanche.");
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
        extractionMethod: ocrPages.length === 0 ? "text" : hasDirect ? "mixed" : "OCR",
        ocrPages,
        blankPages,
        ...(ocrPages.length ? {ocrLanguage: "fra+eng"} : {})
      }
    };
  } finally {
    await parser.destroy();
  }
}
