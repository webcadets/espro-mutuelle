
import * as XLSX from "xlsx";

export interface ExcelExtractionResult {
  text: string;
  sheetCount: number;
  sheetNames: string[];
}

export async function extractExcel(
  buffer: Buffer
): Promise<ExcelExtractionResult> {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier Excel est vide.");
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true
  });

  const sheetNames = workbook.SheetNames;

  if (sheetNames.length === 0) {
    throw new Error("Aucune feuille trouvée dans le fichier Excel.");
  }

  const extractedSheets = sheetNames.map((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];

    if (!worksheet) {
      return `FEUILLE : ${sheetName}\nAucune donnée disponible.`;
    }

    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: false
    });

    const formattedRows = rows.map((row) =>
      row
        .map((cell) =>
          String(cell ?? "")
            .replace(/\r?\n/g, " ")
            .replace(/\|/g, "\\|")
        )
        .join(" | ")
    );

    return `FEUILLE : ${sheetName}\n${formattedRows.join("\n")}`;
  });

  const text = extractedSheets.join("\n\n").trim();

  if (!text) {
    throw new Error("Aucune donnée détectée dans le fichier Excel.");
  }

  return {
    text,
    sheetCount: sheetNames.length,
    sheetNames
  };
}
