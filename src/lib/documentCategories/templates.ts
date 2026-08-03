import type { CategoryDraft } from './utils';

export interface CategoryTemplate {
  id: string;
  label: string;
  description: string;
  icon: string;
  color: string;
  tree: TemplateNode[];
}

export interface TemplateNode {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  children?: TemplateNode[];
}

export const CATEGORY_TEMPLATES: CategoryTemplate[] = [
  {
    id: 'entreprise',
    label: 'Mutuelle d\'entreprise',
    description: 'Structure adaptée aux mutuelles d\'entreprise et comités d\'établissement.',
    icon: 'Building2',
    color: '#0ea5e9',
    tree: [
      {
        name: 'Gouvernance',
        description: 'Documents de gouvernance et instances dirigeantes.',
        icon: 'Landmark',
        children: [
          { name: 'Statuts', description: 'Statuts de la mutuelle.' },
          { name: 'Règlement intérieur' },
          { name: 'Assemblée Générale', description: 'Convocations, procès-verbaux AG.' },
          { name: 'Conseil d\'Administration' },
          { name: 'Bureau Exécutif' },
        ],
      },
      {
        name: 'Prestations',
        description: 'Toutes les prestations accordées aux adhérents.',
        icon: 'Heart',
        children: [
          { name: 'Décès' },
          { name: 'Mariage' },
          { name: 'Naissance' },
          { name: 'Maladie' },
          { name: 'Assistance exceptionnelle' },
          { name: 'Remboursements' },
        ],
      },
      {
        name: 'RH & Adhérents',
        icon: 'Users',
        children: [
          { name: 'Adhésions' },
          { name: 'Radiations' },
          { name: 'Cotisations' },
        ],
      },
      {
        name: 'Comptabilité',
        icon: 'Calculator',
        children: [
          { name: 'Budget' },
          { name: 'Comptes annuels' },
          { name: 'Factures' },
        ],
      },
    ],
  },
  {
    id: 'association',
    label: 'Association',
    description: 'Organisation associative avec instances et projets.',
    icon: 'Handshake',
    color: '#8b5cf6',
    tree: [
      {
        name: 'Gouvernance',
        icon: 'Scale',
        children: [
          { name: 'Statuts' },
          { name: 'PV AG' },
          { name: 'Conseil d\'administration' },
        ],
      },
      { name: 'Projets', icon: 'Clipboard' },
      { name: 'Communication', icon: 'Megaphone' },
      { name: 'Partenariats', icon: 'Handshake' },
    ],
  },
  {
    id: 'cooperative',
    label: 'Coopérative',
    description: 'Gestion coopérative avec parts sociales et assemblées.',
    icon: 'Coins',
    color: '#22c55e',
    tree: [
      {
        name: 'Gouvernance coopérative',
        children: [
          { name: 'Statuts' },
          { name: 'Règlement intérieur' },
          { name: 'Assemblées générales' },
        ],
      },
      { name: 'Parts sociales', icon: 'Coins' },
      { name: 'Membres', icon: 'Users' },
      { name: 'Comptabilité', icon: 'Calculator' },
    ],
  },
  {
    id: 'sante',
    label: 'Assurance santé',
    description: 'Organisation orientée remboursements et soins.',
    icon: 'Stethoscope',
    color: '#ef4444',
    tree: [
      {
        name: 'Remboursements',
        icon: 'Heart',
        children: [
          { name: 'Consultations' },
          { name: 'Hospitalisation' },
          { name: 'Optique' },
          { name: 'Dentaire' },
        ],
      },
      { name: 'Conventions', icon: 'FileText' },
      { name: 'Réseaux de soins', icon: 'Stethoscope' },
      { name: 'Juridique', icon: 'Gavel' },
    ],
  },
  {
    id: 'professionnelle',
    label: 'Organisation professionnelle',
    description: 'Ordre, syndicat ou organisation métier.',
    icon: 'Briefcase',
    color: '#6366f1',
    tree: [
      { name: 'Instances', icon: 'Landmark' },
      { name: 'Formation', icon: 'GraduationCap' },
      { name: 'Déontologie', icon: 'Shield' },
      { name: 'Communication', icon: 'Megaphone' },
    ],
  },
  {
    id: 'custom',
    label: 'Personnalisé',
    description: 'Arborescence minimale à personnaliser librement.',
    icon: 'Folder',
    color: '#64748b',
    tree: [
      { name: 'Documents généraux', description: 'Documents transverses.' },
      { name: 'Archives', icon: 'Archive', description: 'Documents archivés.' },
    ],
  },
];

export function templateToDrafts(
  template: CategoryTemplate,
  startOrder = 0,
): { drafts: CategoryDraft[]; parentMap: Map<string, string | null> } {
  const drafts: CategoryDraft[] = [];
  const pathToTempId = new Map<string, string>();
  const parentMap = new Map<string, string | null>();
  let order = startOrder;

  const walk = (nodes: TemplateNode[], parentPath: string | null, parentTempId: string | null) => {
    nodes.forEach((node) => {
      const path = parentPath ? `${parentPath}/${node.name}` : node.name;
      const tempId = path;
      pathToTempId.set(path, tempId);
      parentMap.set(tempId, parentTempId);
      drafts.push({
        name: node.name,
        description: node.description ?? '',
        icon: node.icon ?? template.icon,
        color: node.color ?? template.color,
        parent_id: null,
        order_index: order++,
        is_visible: true,
        is_active: true,
      });
      if (node.children?.length) walk(node.children, path, tempId);
    });
  };

  walk(template.tree, null, null);
  return { drafts, parentMap };
}
