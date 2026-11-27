import { submitValidatedImport } from '@/services/importService';
import type { ImportDefinition, ImportRecord } from '@/types/import';

export type MutualistImportRow = ImportRecord & {
  full_name: string;
  email: string;
  phone: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+[1-9]\d{7,14}$/;

export const mutualistImportDefinition: ImportDefinition<MutualistImportRow> = {
  duplicateKey: 'email',
  submitRows: (rows, comment) => submitValidatedImport('import-mutualists', rows, comment),
  columns: [
    {
      key: 'full_name',
      label: 'Nom complet',
      aliases: ['nom', 'full name'],
      required: true,
      normalize: (value) => typeof value === 'string' ? value.trim() : value,
      validate: (value) => typeof value === 'string' && value.length >= 2 ? undefined : 'Le nom complet doit contenir au moins 2 caractères.',
    },
    {
      key: 'email',
      label: 'Adresse e-mail',
      aliases: ['email', 'e-mail', 'mail'],
      required: true,
      normalize: (value) => typeof value === 'string' ? value.trim().toLocaleLowerCase() : value,
      validate: (value) => typeof value === 'string' && emailPattern.test(value) ? undefined : 'L’adresse e-mail est invalide.',
    },
    {
      key: 'phone',
      label: 'Téléphone',
      aliases: ['telephone', 'numéro de téléphone', 'phone'],
      required: true,
      normalize: (value) => typeof value === 'string' ? value.replace(/[\s.-]/g, '') : value,
      validate: (value) => typeof value === 'string' && phonePattern.test(value) ? undefined : 'Le téléphone doit être au format international, par exemple +221770000000.',
    },
  ],
};
