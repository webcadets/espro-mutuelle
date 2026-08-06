import type { ImportDefinition, ImportRecord } from '@/types/import';

export type MutualistImportRow = ImportRecord & {
  full_name: string;
  email: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const mutualistImportDefinition: ImportDefinition<MutualistImportRow> = {
  duplicateKey: 'email',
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
  ],
};
