import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';
import type { ImportReadResult, ImportRecord, ImportRow, ImportSubmissionResult } from '@/types/import';

export class ImportFileReadError extends Error {}

export async function readImportFile(file: File): Promise<ImportReadResult> {
  let workbook: XLSX.WorkBook;

  try {
    workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true, type: 'array' });
  } catch {
    throw new ImportFileReadError('Le fichier ne peut pas être lu. Vérifiez son format.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new ImportFileReadError('Le fichier ne contient aucune feuille exploitable.');

  const worksheet = workbook.Sheets[firstSheetName];
  const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: null });
  const [headerRow, ...dataRows] = sheetRows;

  if (!headerRow?.some((cell) => String(cell ?? '').trim())) {
    throw new ImportFileReadError('La première ligne doit contenir les en-têtes des colonnes.');
  }

  const headers = headerRow.map((cell) => String(cell ?? '').trim());
  const rows = dataRows
    .filter((row) => row.some((cell) => cell !== null && String(cell).trim() !== ''))
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? null])));

  if (rows.length === 0) throw new ImportFileReadError('Le fichier ne contient aucune ligne à prévisualiser.');

  return { headers, rows };
}

export async function submitValidatedImport<T extends ImportRecord>(
  functionName: string,
  rows: ImportRow<T>[],
  comment?: string,
): Promise<ImportSubmissionResult> {
  const { data, error } = await supabase.functions.invoke<ImportSubmissionResult>(functionName, {
    body: {
      rows: rows.map(({ sourceRowNumber, values }) => ({ sourceRowNumber, values })),
      comment: comment?.trim() || undefined,
    },
  });

  if (error) throw new Error(error.message);
  if (!data) throw new Error('Le serveur n’a retourné aucun résultat d’import.');

  return data;
}
