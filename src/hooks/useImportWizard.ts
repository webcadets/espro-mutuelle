import { useState } from 'react';
import { ImportFileReadError, readImportFile } from '@/services/importService';
import type { ImportDefinition, ImportRecord, ImportSubmissionResult, ImportValidationResult } from '@/types/import';
import { validateImportRows } from '@/utils/import/validateImportRows';

type UseImportWizardOptions = {
  acceptedFormats: string[];
  maxFileSize?: number;
};

function getExtension(file: File) {
  const lastDotIndex = file.name.lastIndexOf('.');
  return lastDotIndex >= 0 ? file.name.slice(lastDotIndex).toLocaleLowerCase() : '';
}

export function useImportWizard<T extends ImportRecord>(
  definition: ImportDefinition<T>,
  { acceptedFormats, maxFileSize }: UseImportWizardOptions,
) {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ImportValidationResult<T> | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<ImportSubmissionResult | null>(null);
  const [isReading, setIsReading] = useState(false);

  const next = async (comment?: string) => {
    if (currentStep !== 2 || !definition.submitRows) {
      setCurrentStep((step) => step + 1);
      return;
    }

    const validRows = validation?.rows.filter((row) => row.status === 'valid') ?? [];
    if (validRows.length === 0) {
      setFileError('Aucune ligne valide ne peut être importée.');
      return;
    }

    setIsReading(true);
    setFileError(null);
    try {
      setSubmissionResult(await definition.submitRows(validRows, comment));
      setCurrentStep((step) => step + 1);
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'L’import a échoué.');
    } finally {
      setIsReading(false);
    }
  };
  const previous = () => setCurrentStep((step) => Math.max(0, step - 1));

  const selectFile = async (file: File | null) => {
    setSelectedFile(file);
    setValidation(null);
    setFileError(null);
    setSubmissionResult(null);
    if (!file) return;

    if (!acceptedFormats.map((format) => format.toLocaleLowerCase()).includes(getExtension(file))) {
      setFileError(`Format non pris en charge. Formats acceptés : ${acceptedFormats.join(', ')}.`);
      return;
    }
    if (maxFileSize && file.size > maxFileSize) {
      setFileError(`Le fichier dépasse la taille maximale autorisée.`);
      return;
    }

    setIsReading(true);
    try {
      const readResult = await readImportFile(file);
      setValidation(validateImportRows(readResult, definition));
    } catch (error) {
      setFileError(error instanceof ImportFileReadError ? error.message : 'Une erreur est survenue pendant la lecture du fichier.');
    } finally {
      setIsReading(false);
    }
  };

  const reset = () => {
    setCurrentStep(0);
    setSelectedFile(null);
    setValidation(null);
    setFileError(null);
    setSubmissionResult(null);
  };

  return {
    currentStep,
    selectedFile,
    setSelectedFile,
    selectFile,
    validation,
    submissionResult,
    fileError,
    isReading,
    next,
    previous,
    reset,
  };
}
