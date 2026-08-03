import type { CategoryDraft } from './utils';

export interface AIGeneratedTree {
  root: CategoryDraft;
  children: { draft: CategoryDraft; parentName: string }[];
}

const AI_PRESETS: Record<string, { icon: string; color: string; children: { name: string; description?: string }[] }> = {
  prestations: {
    icon: 'Heart',
    color: '#ec4899',
    children: [
      { name: 'Décès', description: 'Documents relatifs aux prestations décès.' },
      { name: 'Mariage', description: 'Prestations et dossiers mariage.' },
      { name: 'Naissance', description: 'Allocations et dossiers naissance.' },
      { name: 'Maladie', description: 'Aides en cas de maladie.' },
      { name: 'Assistance exceptionnelle', description: 'Demandes d\'aide exceptionnelle.' },
      { name: 'Remboursements', description: 'Remboursements de frais aux adhérents.' },
    ],
  },
  gouvernance: {
    icon: 'Landmark',
    color: '#6366f1',
    children: [
      { name: 'Statuts', description: 'Statuts de la mutuelle.' },
      { name: 'Règlement intérieur', description: 'Règles internes de fonctionnement.' },
      { name: 'Assemblée Générale', description: 'Convocations et procès-verbaux AG.' },
      { name: 'Conseil d\'Administration', description: 'Décisions et PV du CA.' },
      { name: 'Bureau Exécutif', description: 'Documents du bureau exécutif.' },
      { name: 'Décisions', description: 'Décisions officielles.' },
      { name: 'Procès-verbaux', description: 'Procès-verbaux des instances.' },
    ],
  },
  rh: {
    icon: 'Users',
    color: '#0ea5e9',
    children: [
      { name: 'Recrutement' },
      { name: 'Contrats' },
      { name: 'Formation' },
      { name: 'Discipline' },
      { name: 'Paie' },
    ],
  },
  juridique: {
    icon: 'Gavel',
    color: '#64748b',
    children: [
      { name: 'Contrats' },
      { name: 'Contentieux' },
      { name: 'Conformité' },
      { name: 'Assurances' },
    ],
  },
  communication: {
    icon: 'Megaphone',
    color: '#f97316',
    children: [
      { name: 'Communiqués' },
      { name: 'Newsletters' },
      { name: 'Réseaux sociaux' },
      { name: 'Événements' },
    ],
  },
  comptabilite: {
    icon: 'Calculator',
    color: '#22c55e',
    children: [
      { name: 'Budget' },
      { name: 'Comptes annuels' },
      { name: 'Factures' },
      { name: 'Trésorerie' },
      { name: 'Audit' },
    ],
  },
  prets: {
    icon: 'Coins',
    color: '#eab308',
    children: [
      { name: 'Demandes de prêt', description: 'Formulaires et demandes.' },
      { name: 'Octrois', description: 'Prêts accordés aux adhérents.' },
      { name: 'Remboursements', description: 'Échéanciers et remboursements.' },
      { name: 'Contentieux prêts' },
    ],
  },
};

function normalizeKey(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function detectPresetKey(input: string): string | null {
  const key = normalizeKey(input);
  if (AI_PRESETS[key]) return key;
  for (const preset of Object.keys(AI_PRESETS)) {
    if (key.includes(preset) || preset.includes(key)) return preset;
  }
  const aliases: Record<string, string> = {
    'prestation': 'prestations',
    'rh ressources humaines': 'rh',
    'compta': 'comptabilite',
    'comptabilite': 'comptabilite',
    'juridique legal': 'juridique',
    'comm': 'communication',
    'pret': 'prets',
    'prêts': 'prets',
  };
  for (const [alias, preset] of Object.entries(aliases)) {
    if (key.includes(alias)) return preset;
  }
  return null;
}

export function generateCategoryTree(prompt: string, orderStart = 0): AIGeneratedTree {
  const trimmed = prompt.trim();
  const presetKey = detectPresetKey(trimmed);
  const preset = presetKey ? AI_PRESETS[presetKey] : null;
  const rootName = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);

  const root: CategoryDraft = {
    name: rootName,
    description: preset
      ? `Catégorie principale : ${rootName}.`
      : `Documents relatifs à ${rootName}.`,
    icon: preset?.icon ?? 'Folder',
    color: preset?.color ?? '#14b8a6',
    parent_id: null,
    order_index: orderStart,
    is_visible: true,
    is_active: true,
  };

  const defaultChildren = [
    { name: 'Documents généraux', description: `Documents généraux sur ${rootName}.` },
    { name: 'Archives', description: `Archives ${rootName}.` },
    { name: 'Modèles', description: `Modèles et formulaires ${rootName}.` },
  ];

  const childDefs = preset?.children ?? defaultChildren;
  const children = childDefs.map((c, i) => ({
    parentName: rootName,
    draft: {
      name: c.name,
      description: c.description ?? `Documents : ${c.name} (${rootName}).`,
      icon: preset?.icon ?? 'FileText',
      color: preset?.color ?? '#14b8a6',
      parent_id: null,
      order_index: orderStart + i + 1,
      is_visible: true,
      is_active: true,
    } satisfies CategoryDraft,
  }));

  return { root, children };
}
