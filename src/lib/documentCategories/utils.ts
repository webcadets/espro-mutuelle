import type { DocumentCategory, DocumentCategoryPreference } from '@/lib/types';
import type { SortMode } from './constants';

export interface CategoryTreeNode extends DocumentCategory {
  children: CategoryTreeNode[];
  depth: number;
}

export interface CategoryDraft {
  name: string;
  description: string;
  icon: string;
  color: string;
  parent_id: string | null;
  order_index: number;
  is_visible: boolean;
  is_active: boolean;
}

export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    || 'categorie';
}

export function uniqueSlug(base: string, existing: string[]): string {
  let slug = slugify(base);
  let i = 1;
  while (existing.includes(slug)) {
    slug = `${slugify(base)}-${i++}`;
  }
  return slug;
}

export function buildTree(categories: DocumentCategory[]): CategoryTreeNode[] {
  const map = new Map<string, CategoryTreeNode>();
  categories.forEach((c) => map.set(c.id, { ...c, children: [], depth: 0 }));

  const roots: CategoryTreeNode[] = [];
  map.forEach((node) => {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const setDepth = (nodes: CategoryTreeNode[], depth: number) => {
    nodes.forEach((n) => {
      n.depth = depth;
      setDepth(n.children, depth + 1);
    });
  };
  setDepth(roots, 0);

  const sortNodes = (nodes: CategoryTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return a.order_index - b.order_index || a.name.localeCompare(b.name, 'fr');
    });
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(roots);
  return roots;
}

export function flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
  const out: CategoryTreeNode[] = [];
  const walk = (list: CategoryTreeNode[]) => {
    list.forEach((n) => {
      out.push(n);
      walk(n.children);
    });
  };
  walk(nodes);
  return out;
}

export function getDescendantIds(categories: DocumentCategory[], id: string): Set<string> {
  const set = new Set<string>();
  const walk = (parentId: string) => {
    categories.filter((c) => c.parent_id === parentId).forEach((c) => {
      set.add(c.id);
      walk(c.id);
    });
  };
  walk(id);
  return set;
}

export function isValidMove(
  categories: DocumentCategory[],
  categoryId: string,
  newParentId: string | null,
): boolean {
  if (newParentId === categoryId) return false;
  if (!newParentId) return true;
  const descendants = getDescendantIds(categories, categoryId);
  return !descendants.has(newParentId);
}

export function applyPreferences(
  categories: DocumentCategory[],
  prefs: DocumentCategoryPreference[],
): DocumentCategory[] {
  const prefMap = new Map(prefs.map((p) => [p.category_id, p]));
  return categories
    .map((c) => {
      const pref = prefMap.get(c.id);
      if (!pref) return { ...c, display_name: c.name };
      if (pref.is_hidden) return null;
      return {
        ...c,
        name: pref.name_override ?? c.name,
        display_name: pref.name_override ?? c.name,
      };
    })
    .filter(Boolean) as DocumentCategory[];
}

export function sortCategories(categories: DocumentCategory[], mode: SortMode): DocumentCategory[] {
  const list = [...categories];
  switch (mode) {
    case 'name':
      return list.sort((a, b) => (a.display_name ?? a.name).localeCompare(b.display_name ?? b.name, 'fr'));
    case 'date':
      return list.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
    case 'documents':
      return list.sort((a, b) => (b.document_count ?? 0) - (a.document_count ?? 0));
    case 'order':
    default:
      return list.sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return a.order_index - b.order_index || a.name.localeCompare(b.name, 'fr');
      });
  }
}

export function filterCategories(categories: DocumentCategory[], query: string): DocumentCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return categories;
  return categories.filter(
    (c) =>
      (c.display_name ?? c.name).toLowerCase().includes(q) ||
      (c.description ?? '').toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q),
  );
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 o';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function getParentOptions(
  categories: DocumentCategory[],
  excludeId?: string,
): DocumentCategory[] {
  const exclude = excludeId ? new Set([excludeId, ...getDescendantIds(categories, excludeId)]) : new Set<string>();
  return categories.filter((c) => !exclude.has(c.id));
}
