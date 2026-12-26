
import { parse } from "csv-parse/sync";

export interface CsvExtractionResult {
  text: string;
  rowCount: number;
  columnCount: number;
}

export function extractCsv(
  buffer: Buffer
): CsvExtractionResult {
  if (!buffer || buffer.length === 0) {
    throw new Error("Le fichier CSV est vide.");
  }

  const content = buffer.toString("utf-8");

  const records = parse(content, {
    bom: true,
    skip_empty_lines: true,
    relax_column_count: true,
    trim: true
  }) as string[][];

  if (records.length === 0) {
    throw new Error("Aucune donnée détectée dans le fichier CSV.");
  }

  const headers = records[0];
  const dataRows = records.slice(1);

  const text = records
    .map((row) => row.join(" | "))
    .join("\n")
    .trim();

  return {
    text,
    rowCount: dataRows.length,
    columnCount: headers.length
  };
}
