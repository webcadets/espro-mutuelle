import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useImportWizard } from '@/hooks/useImportWizard';
import type { ImportDefinition, ImportRecord } from '@/types/import';
import { FileDropzone } from './FileDropzone';
import { ImportFileErrors } from './ImportFileErrors';
import { ImportPreviewTable } from './ImportPreviewTable';
import { ImportValidationSummary } from './ImportValidationSummary';

export interface ImportWizardProps<T extends ImportRecord = ImportRecord> {
  open: boolean;
  title: string;
  description?: string;
  importType: string;
  acceptedFormats: string[];
  maxFileSize?: number;
  steps: string[];
  definition: ImportDefinition<T>;
  currentStep?: number;
  onClose: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  onFileSelected?: (file: File) => void;
  onComplete?: () => void;
  completeLabel?: string;
  children?: ReactNode;
}

export function ImportWizard<T extends ImportRecord>({
  open,
  onClose,
  title,
  description,
  importType,
  acceptedFormats,
  maxFileSize,
  steps,
  definition,
  currentStep: currentStepProp,
  onNext,
  onPrevious,
  onFileSelected,
  onComplete,
  completeLabel = 'Terminer',
  children,
}: ImportWizardProps<T>) {
  const {
    currentStep: wizardCurrentStep,
    selectedFile,
    selectFile,
    validation,
    submissionResult,
    fileError,
    isReading,
    next,
    previous,
    reset,
  } = useImportWizard(definition, { acceptedFormats, maxFileSize });
  const [submissionComment, setSubmissionComment] = useState('');
  const currentStep = currentStepProp ?? wizardCurrentStep;
  const lastStepIndex = Math.max(steps.length - 1, 0);
  const isLastStep = currentStep >= lastStepIndex;
  const progress = steps.length > 1 ? (currentStep / lastStepIndex) * 100 : 100;

  const handleClose = () => {
    reset();
    setSubmissionComment('');
    onClose();
  };

  const handleFileSelect = async (file: File | null) => {
    await selectFile(file);
    if (file) onFileSelected?.(file);
  };

  const handlePrevious = () => {
    if (currentStepProp === undefined) previous();
    onPrevious?.();
  };

  const handleNext = () => {
    if (currentStepProp === undefined && currentStep < lastStepIndex) next(submissionComment);
    onNext?.();
  };

  const handleComplete = () => {
    handleClose();
    onComplete?.();
  };

  const renderStepContent = () => {
    if (currentStep === 0) {
      return children ?? <FileDropzone file={selectedFile} onFileSelect={handleFileSelect} acceptedFormats={acceptedFormats} maxFileSize={maxFileSize} />;
    }
    if (currentStep === 1 && validation) return <ImportPreviewTable columns={definition.columns} rows={validation.rows} />;
    if (currentStep === 2 && validation) {
      return (
        <div className="space-y-4">
          <ImportValidationSummary summary={validation.summary} />
          {importType === 'members' && (
            <Textarea
              label="Commentaire à envoyer au mutualiste"
              value={submissionComment}
              onChange={(event) => setSubmissionComment(event.target.value)}
              rows={4}
              placeholder="Laissez vide si aucun commentaire n'est nécessaire."
            />
          )}
        </div>
      );
    }
    if ((currentStep === 3 || currentStep === 4) && submissionResult) {
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-ink-100 bg-ink-50 p-4">
            <p className="font-semibold text-ink-900">Import terminé</p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-2xl font-bold text-emerald-600">{submissionResult.created}</p>
                <p className="text-xs text-ink-500">Créés</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-600">{submissionResult.skipped}</p>
                <p className="text-xs text-ink-500">Ignorés</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-600">{submissionResult.failed}</p>
                <p className="text-xs text-ink-500">Échoués</p>
              </div>
            </div>
          </div>

          {submissionResult.errors.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-semibold">Détail des erreurs</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {submissionResult.errors.map((error) => (
                  <li key={`${error.sourceRowNumber}-${error.message}`}>Ligne {error.sourceRowNumber} : {error.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }
    return <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-500">Cette étape sera activée lors du prochain sprint d’import.</p>;
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={title}
      description={description}
      footer={
        isLastStep ? (
          <Button onClick={handleComplete}>{completeLabel}</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={handleClose}>Annuler</Button>
            <Button variant="secondary" onClick={handlePrevious} disabled={currentStep === 0 || isReading}>Précédent</Button>
            <Button onClick={handleNext} loading={isReading} disabled={currentStep === 0 && !validation}>
              Suivant
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        <div data-import-type={importType} data-accepted-formats={acceptedFormats.join(',')} data-max-file-size={maxFileSize}>
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-ink-500">
              <span>Étape {Math.min(currentStep + 1, steps.length || 1)} sur {steps.length || 1}</span>
              <span>{steps[currentStep] ?? 'Import'}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-100">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
            </div>
            <div className="mt-2 flex justify-between gap-2 text-[11px] text-ink-400">
              {steps.map((step, index) => (
                <span key={step} className={index <= currentStep ? 'text-brand-600' : undefined}>{step}</span>
              ))}
            </div>
          </div>

          {fileError && <ImportFileErrors errors={[{ type: 'file', message: fileError }]} />}
          {validation && <ImportFileErrors errors={validation.fileErrors} />}
          {renderStepContent()}
        </div>
      </div>
    </Modal>
  );
}
