import type {
  ImportColumnDefinition,
  ImportDefinition,
  ImportFileError,
  ImportReadResult,
  ImportRecord,
  ImportRow,
  ImportValidationResult,
} from '@/types/import';
import { normalizeImportHeader, normalizeImportValue } from './normalizeImportValue';

function isEmpty(value: unknown) {
  return value === null || value === undefined || value === '';
}

function getSourceHeader<T extends ImportRecord>(headers: string[], column: ImportColumnDefinition<T>) {
  const acceptedNames = [column.key, column.label, ...(column.aliases ?? [])].map(normalizeImportHeader);
  return headers.find((header) => acceptedNames.includes(normalizeImportHeader(header)));
}

export function validateImportRows<T extends ImportRecord>(
  readResult: ImportReadResult,
  definition: ImportDefinition<T>,
): ImportValidationResult<T> {
  const sourceHeaders = new Map(definition.columns.map((column) => [column.key, getSourceHeader(readResult.headers, column)]));
  const fileErrors: ImportFileError[] = definition.columns
    .filter((column) => column.required && !sourceHeaders.get(column.key))
    .map((column) => ({ type: 'header', message: `Colonne requise absente : ${column.label}.` }));

  const rows = readResult.rows.map((sourceRow, index): ImportRow<T> => {
    const values: Partial<T> = {};
    const errors = [] as ImportRow<T>['errors'];

    definition.columns.forEach((column) => {
      const sourceHeader = sourceHeaders.get(column.key);
      const rawValue = sourceHeader ? sourceRow[sourceHeader] : null;
      const value = column.normalize?.(normalizeImportValue(rawValue)) ?? normalizeImportValue(rawValue);
      values[column.key] = value as T[typeof column.key];

      if (column.required && isEmpty(value)) {
        errors.push({ field: column.key, message: `${column.label} est requis.`, type: 'required' });
      }

      const validationMessage = !isEmpty(value) ? column.validate?.(value, values) : undefined;
      if (validationMessage) errors.push({ field: column.key, message: validationMessage, type: 'invalid' });
    });

    return {
      sourceRowNumber: index + 2,
      values,
      errors,
      status: errors.length === 0 ? 'valid' : 'invalid',
    };
  });

  const duplicateRows = new Set<number>();
  const duplicateKey = definition.duplicateKey;
  if (duplicateKey) {
    const seenValues = new Map<string, number[]>();
    rows.forEach((row, index) => {
      const value = row.values[duplicateKey];
      if (isEmpty(value)) return;
      const normalizedValue = String(value).trim().toLocaleLowerCase();
      const indices = seenValues.get(normalizedValue) ?? [];
      indices.push(index);
      seenValues.set(normalizedValue, indices);
    });

    seenValues.forEach((indices) => {
      if (indices.length < 2) return;
      indices.forEach((index) => {
        const row = rows[index];
        row.errors.push({ field: duplicateKey, message: 'Valeur dupliquée dans le fichier.', type: 'duplicate' });
        row.status = 'invalid';
        duplicateRows.add(index);
      });
    });
  }

  const valid = rows.filter((row) => row.status === 'valid').length;
  return {
    rows,
    fileErrors,
    summary: {
      total: rows.length,
      valid,
      invalid: rows.length - valid,
      duplicates: duplicateRows.size,
    },
  };
}
