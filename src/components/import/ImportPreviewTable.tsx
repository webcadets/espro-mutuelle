import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { ImportColumnDefinition, ImportRecord, ImportRow } from '@/types/import';

type ImportPreviewTableProps<T extends ImportRecord> = {
  columns: ImportColumnDefinition<T>[];
  rows: ImportRow<T>[];
};

const pageSize = 10;

export function ImportPreviewTable<T extends ImportRecord>({ columns, rows }: ImportPreviewTableProps<T>) {
  const [page, setPage] = useState(0);
  const visibleColumns = columns.filter((column) => column.preview !== false);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleRows = rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  return (
    <div className="overflow-hidden rounded-xl border border-ink-100">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500">
            <tr>
              <th className="px-4 py-3">Ligne</th>
              {visibleColumns.map((column) => <th key={column.key} className="px-4 py-3">{column.label}</th>)}
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {visibleRows.map((row) => (
              <tr key={row.sourceRowNumber}>
                <td className="px-4 py-3 text-ink-500">{row.sourceRowNumber}</td>
                {visibleColumns.map((column) => <td key={column.key} className="px-4 py-3 text-ink-900">{String(row.values[column.key] ?? '—')}</td>)}
                <td className="px-4 py-3">
                  <Badge tone={row.status === 'valid' ? 'success' : 'danger'}>{row.status === 'valid' ? 'Valide' : 'À corriger'}</Badge>
                  {row.errors.length > 0 && <p className="mt-1 max-w-56 text-xs text-red-600">{row.errors.map((error) => error.message).join(' ')}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <div className="flex items-center justify-between border-t border-ink-100 bg-white px-4 py-3">
          <span className="text-xs text-ink-500">Page {currentPage + 1} sur {pageCount}</span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={currentPage === 0} onClick={() => setPage((value) => value - 1)}>Précédent</Button>
            <Button size="sm" variant="secondary" disabled={currentPage >= pageCount - 1} onClick={() => setPage((value) => value + 1)}>Suivant</Button>
          </div>
        </div>
      )}
    </div>
  );
}
