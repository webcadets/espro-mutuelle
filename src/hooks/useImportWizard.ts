import { useState } from 'react';

export function useImportWizard() {
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const next = () => setCurrentStep((step) => step + 1);
  const previous = () => setCurrentStep((step) => Math.max(0, step - 1));
  const reset = () => {
    setCurrentStep(0);
    setSelectedFile(null);
  };

  return {
    currentStep,
    selectedFile,
    setSelectedFile,
    next,
    previous,
    reset,
  };
}
