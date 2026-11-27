export type ImportRecord = Record<string, unknown>;

export type ImportRowError = {
  field?: string;
  message: string;
  type: 'required' | 'invalid' | 'duplicate';
};

export type ImportFileError = {
  message: string;
  type: 'file' | 'header';
};

export type ImportColumnDefinition<T extends ImportRecord> = {
  key: Extract<keyof T, string>;
  label: string;
  aliases?: string[];
  required?: boolean;
  preview?: boolean;
  normalize?: (value: unknown) => unknown;
  validate?: (value: unknown, row: Partial<T>) => string | undefined;
};

export type ImportDefinition<T extends ImportRecord> = {
  columns: ImportColumnDefinition<T>[];
  duplicateKey?: Extract<keyof T, string>;
  submitRows?: (rows: ImportRow<T>[], comment?: string) => Promise<ImportSubmissionResult>;
};

export type ImportReadResult = {
  headers: string[];
  rows: Record<string, unknown>[];
};

export type ImportRow<T extends ImportRecord> = {
  sourceRowNumber: number;
  values: Partial<T>;
  errors: ImportRowError[];
  status: 'valid' | 'invalid';
};

export type ImportSummary = {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
};

export type ImportValidationResult<T extends ImportRecord> = {
  rows: ImportRow<T>[];
  fileErrors: ImportFileError[];
  summary: ImportSummary;
};

export type ImportSubmissionError = {
  sourceRowNumber: number;
  message: string;
};

export type ImportSubmissionResult = {
  created: number;
  skipped: number;
  failed: number;
  errors: ImportSubmissionError[];
};
