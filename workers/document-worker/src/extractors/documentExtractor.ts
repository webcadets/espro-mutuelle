
import { extractPdf } from "./pdfExtractor.js";
import { extractWord } from "./wordExtractor.js";
import { extractExcel } from "./excelExtractor.js";
import { extractCsv } from "./csvExtractor.js";
import { extractImage } from "./imageExtractor.js";
import { extractPowerPoint } from "./powerpointExtractor.js";
import { toMarkdown } from "@mdgate/ppt";
import WordExtractor from "word-extractor";

export interface DocumentExtractionResult {
  text: string;
  metadata: Record<string, unknown>;
}

const legacyWordExtractor = new WordExtractor();

export async function extractDocument(
  buffer: Buffer,
  fileName: string,
  mimeType?: string
): Promise<DocumentExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le document est vide.");
  }

  const extension = fileName.split(".").pop()?.toLowerCase();

  switch (extension) {
    case "pdf": {
      const result = await extractPdf(buffer);
      return {
        text: result.text,
        metadata: {
          pageCount: result.pageCount,
          ...result.metadata
        }
      };
    }

    case "docx": {
      const result = await extractWord(buffer);
      return {
        text: result.text,
        metadata: result.metadata ?? {}
      };
    }

    case "doc": {
      const document = await legacyWordExtractor.extract(buffer);
      const text = document.getBody()?.trim() ?? "";

      if (!text) {
        throw new Error("Aucun texte détecté dans le fichier Word .doc.");
      }

      return {
        text,
        metadata: { format: "doc" }
      };
    }

    case "xlsx":
    case "xls": {
      const result = await extractExcel(buffer);
      return {
        text: result.text,
        metadata: {
          sheetCount: result.sheetCount,
          sheetNames: result.sheetNames
        }
      };
    }

    case "txt": {
      const text = buffer.toString("utf8").trim();
      if (!text) throw new Error("Fichier texte vide.");
      return {text, metadata: {format: "txt"}};
    }
    case "csv": {
      const result = extractCsv(buffer);
      return {
        text: result.text,
        metadata: {
          rowCount: result.rowCount,
          columnCount: result.columnCount
        }
      };
    }

    case "jpg":
    case "jpeg":
    case "png":
    case "webp": {
      const result = await extractImage(buffer);
      return {
        text: result.text,
        metadata: result.metadata
      };
    }

    case "ppt": {
      const markdown = await toMarkdown(new Uint8Array(buffer));

      if (!markdown.trim()) {
        throw new Error("Aucun texte détecté dans le fichier PowerPoint .ppt.");
      }

      return {
        text: markdown,
        metadata: {
          format: "ppt",
          characterCount: markdown.length
        }
      };
    }

    case "pptx": {
      const result = await extractPowerPoint(buffer, fileName);
      return {
        text: result.text,
        metadata: result.metadata
      };
    }

    default:
      throw new Error(
        `Format non pris en charge : .${extension ?? "inconnu"}`
      );
  }
}
