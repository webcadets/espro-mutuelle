import type { ImportSummary } from '@/types/import';

type ImportValidationSummaryProps = {
  summary: ImportSummary;
};

const items = [
  { key: 'total', label: 'Lignes lues', tone: 'text-ink-900' },
  { key: 'valid', label: 'Valides', tone: 'text-emerald-600' },
  { key: 'invalid', label: 'Invalides', tone: 'text-red-600' },
  { key: 'duplicates', label: 'Doublons', tone: 'text-amber-600' },
] as const;

export function ImportValidationSummary({ summary }: ImportValidationSummaryProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(({ key, label, tone }) => (
        <div key={key} className="rounded-xl border border-ink-100 bg-ink-50 p-3">
          <p className="text-xs text-ink-500">{label}</p>
          <p className={`mt-1 text-xl font-bold ${tone}`}>{summary[key]}</p>
        </div>
      ))}
    </div>
  );
}
