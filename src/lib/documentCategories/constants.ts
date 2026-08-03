export const CATEGORY_COLORS = [
  { value: '#14b8a6', label: 'Teal' },
  { value: '#0ea5e9', label: 'Sky' },
  { value: '#6366f1', label: 'Indigo' },
  { value: '#8b5cf6', label: 'Violet' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#ef4444', label: 'Rouge' },
  { value: '#f97316', label: 'Orange' },
  { value: '#eab308', label: 'Ambre' },
  { value: '#22c55e', label: 'Vert' },
  { value: '#64748b', label: 'Ardoise' },
] as const;

export const CATEGORY_ICON_NAMES = [
  'Folder',
  'Book',
  'Scale',
  'Heart',
  'Users',
  'FileText',
  'Shield',
  'Coins',
  'Archive',
  'Clipboard',
  'Briefcase',
  'Building2',
  'GraduationCap',
  'Stethoscope',
  'Landmark',
  'Gavel',
  'Megaphone',
  'Calculator',
  'Wallet',
  'Handshake',
] as const;

export type CategoryIconName = (typeof CATEGORY_ICON_NAMES)[number];

export type ViewMode = 'list' | 'tree' | 'cards';
export type SortMode = 'name' | 'date' | 'documents' | 'order';

export const VIEW_MODE_LABELS: Record<ViewMode, string> = {
  list: 'Liste',
  tree: 'Arborescence',
  cards: 'Cartes',
};

export const SORT_MODE_LABELS: Record<SortMode, string> = {
  name: 'Nom',
  date: 'Date',
  documents: 'Documents',
  order: 'Ordre personnalisé',
};
