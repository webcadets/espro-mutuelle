export function normalizeImportValue(value: unknown): unknown {
  if (typeof value === 'string') return value.trim().replace(/\s+/g, ' ');
  return value;
}

export function normalizeImportHeader(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}
