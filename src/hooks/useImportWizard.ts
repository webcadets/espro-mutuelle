import { useState } from 'react';
import { ImportFileReadError, readImportFile } from '@/services/importService';
import type { ImportDefinition, ImportRecord, ImportValidationResult } from '@/types/import';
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
  const [isReading, setIsReading] = useState(false);

  const next = () => setCurrentStep((step) => step + 1);
  const previous = () => setCurrentStep((step) => Math.max(0, step - 1));

  const selectFile = async (file: File | null) => {
    setSelectedFile(file);
    setValidation(null);
    setFileError(null);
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
  };

  return {
    currentStep,
    selectedFile,
    setSelectedFile,
    selectFile,
    validation,
    fileError,
    isReading,
    next,
    previous,
    reset,
  };
}
