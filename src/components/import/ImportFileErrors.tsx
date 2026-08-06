import { AlertCircle } from 'lucide-react';
import type { ImportFileError } from '@/types/import';

type ImportFileErrorsProps = {
  errors: ImportFileError[];
};

export function ImportFileErrors({ errors }: ImportFileErrorsProps) {
  if (errors.length === 0) return null;

  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <div className="flex items-center gap-2 font-semibold"><AlertCircle size={16} /> Fichier à corriger</div>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {errors.map((error) => <li key={error.message}>{error.message}</li>)}
      </ul>
    </div>
  );
}
