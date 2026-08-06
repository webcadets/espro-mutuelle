import { type ChangeEvent, type DragEvent, useRef } from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

type FileDropzoneProps = {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  acceptedFormats?: string[];
  maxFileSize?: number;
};

export function FileDropzone({ file, onFileSelect, acceptedFormats = ['.xlsx', '.xls', '.csv'], maxFileSize }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const selectFile = (files: FileList | null) => {
    onFileSelect(files?.item(0) ?? null);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    selectFile(event.dataTransfer.files);
  };

  return (
    <div
      className="rounded-xl border-2 border-dashed border-ink-200 bg-ink-50/50 p-6 text-center"
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept={acceptedFormats.join(',')}
        onChange={handleChange}
      />

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 text-left shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <FileSpreadsheet size={22} className="shrink-0 text-brand-600" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-900">{file.name}</p>
              <p className="text-xs text-ink-400">{Math.ceil(file.size / 1024)} Ko</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={() => onFileSelect(null)} aria-label="Retirer le fichier">
            <X size={16} />
          </Button>
        </div>
      ) : (
        <>
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-600">
            <Upload size={20} />
          </div>
          <p className="font-semibold text-ink-900">Déposez votre fichier ici</p>
          <p className="mt-1 text-sm text-ink-400">Formats acceptés : {acceptedFormats.join(', ')}</p>
          {maxFileSize && <p className="mt-1 text-xs text-ink-400">Taille maximale : {Math.floor(maxFileSize / (1024 * 1024))} Mo</p>}
          <Button className="mt-4" variant="secondary" onClick={() => inputRef.current?.click()}>
            Choisir un fichier
          </Button>
        </>
      )}
    </div>
  );
}
