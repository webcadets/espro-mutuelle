import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Star, MoreVertical, Pencil, Trash2, GripVertical, ChevronRight, ChevronDown,
  FileText, FolderTree, HardDrive, Clock, Lock, EyeOff,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CategoryIcon } from './CategoryIcon';
import { formatBytes } from '@/lib/documentCategories';
import { formatDate } from '@/lib/subscription';
import type { CategoryTreeNode } from '@/lib/documentCategories/utils';
import type { DocumentCategory } from '@/lib/types';

export interface CategoryActions {
  onEdit: (cat: DocumentCategory) => void;
  onDelete: (cat: DocumentCategory) => void;
  onTogglePin: (cat: DocumentCategory) => void;
  onHideSystem?: (cat: DocumentCategory) => void;
  onDragStart?: (id: string) => void;
  onDragOver?: (e: React.DragEvent, id: string) => void;
  onDrop?: (targetId: string | null) => void;
  dragOverId?: string | null;
}

interface SharedProps extends CategoryActions {
  categories: DocumentCategory[];
}

function CategoryRowMenu({ cat, actions }: { cat: DocumentCategory; actions: CategoryActions }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label="Actions">
        <MoreVertical size={16} />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-ink-900 rounded-xl shadow-card-lg border border-ink-200 dark:border-ink-700 z-20 overflow-hidden">
            <button onClick={() => { actions.onEdit(cat); setOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-ink-800"><Pencil size={14} /> Modifier</button>
            <button onClick={() => { actions.onTogglePin(cat); setOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-ink-800">
              <Star size={14} /> {cat.is_pinned ? 'Retirer des favoris' : 'Épingler'}
            </button>
            {cat.is_system && actions.onHideSystem && (
              <button onClick={() => { actions.onHideSystem!(cat); setOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-ink-800"><EyeOff size={14} /> Masquer</button>
            )}
            {!cat.is_locked && (
              <button onClick={() => { actions.onDelete(cat); setOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 size={14} /> Supprimer</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatsRow({ cat }: { cat: DocumentCategory }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-ink-400 dark:text-ink-500">
      <span className="inline-flex items-center gap-1"><FileText size={12} />{cat.document_count ?? 0} doc.</span>
      <span className="inline-flex items-center gap-1"><HardDrive size={12} />{formatBytes(cat.total_size ?? 0)}</span>
      <span className="inline-flex items-center gap-1"><FolderTree size={12} />{cat.children_count ?? 0} sous-cat.</span>
      <span className="inline-flex items-center gap-1"><Clock size={12} />{formatDate(cat.updated_at)}</span>
    </div>
  );
}

export function CategoryListView({ categories, ...actions }: SharedProps) {
  return (
    <div className="divide-y divide-ink-100 dark:divide-ink-800">
      <AnimatePresence>
        {categories.map((cat) => (
          <motion.div
            key={cat.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            draggable={!!actions.onDragStart}
            onDragStart={() => actions.onDragStart?.(cat.id)}
            onDragOver={(e) => actions.onDragOver?.(e, cat.id)}
            onDrop={() => actions.onDrop?.(cat.id)}
            className={`flex items-center gap-3 p-4 hover:bg-ink-50/80 dark:hover:bg-ink-800/50 transition ${
              actions.dragOverId === cat.id ? 'ring-2 ring-brand-500/40 bg-brand-50/30' : ''
            }`}
          >
            {actions.onDragStart && (
              <GripVertical size={16} className="text-ink-300 cursor-grab shrink-0" />
            )}
            <CategoryIcon name={cat.icon} color={cat.color} size={16} className="!rounded-lg" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold text-ink-900 dark:text-ink-100 truncate">{cat.display_name ?? cat.name}</p>
                {cat.is_pinned && <Star size={14} className="text-amber-500 fill-amber-500" />}
                {cat.is_system && <Badge tone="brand">Système</Badge>}
                {cat.is_locked && <Lock size={12} className="text-ink-400" />}
                {!cat.is_visible && <Badge tone="neutral">Masquée</Badge>}
              </div>
              {cat.description && <p className="text-sm text-ink-500 dark:text-ink-400 truncate mt-0.5">{cat.description}</p>}
              <div className="mt-1.5"><StatsRow cat={cat} /></div>
            </div>
            <CategoryRowMenu cat={cat} actions={actions} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function TreeNode({
  node,
  expanded,
  toggle,
  actions,
}: {
  node: CategoryTreeNode;
  expanded: Set<string>;
  toggle: (id: string) => void;
  actions: CategoryActions;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.id);

  return (
    <div>
      <motion.div
        layout
        draggable={!!actions.onDragStart}
        onDragStart={() => actions.onDragStart?.(node.id)}
        onDragOver={(e) => actions.onDragOver?.(e, node.id)}
        onDrop={() => actions.onDrop?.(node.id)}
        style={{ paddingLeft: `${node.depth * 20 + 16}px` }}
        className={`flex items-center gap-2 py-2.5 pr-4 hover:bg-ink-50 dark:hover:bg-ink-800/50 border-b border-ink-50 dark:border-ink-800/50 ${
          actions.dragOverId === node.id ? 'bg-brand-50/40 dark:bg-brand-950/30' : ''
        }`}
      >
        {actions.onDragStart && <GripVertical size={14} className="text-ink-300 cursor-grab shrink-0" />}
        <button
          type="button"
          onClick={() => hasChildren && toggle(node.id)}
          className={`h-6 w-6 shrink-0 flex items-center justify-center rounded ${hasChildren ? 'hover:bg-ink-100 dark:hover:bg-ink-700' : ''}`}
        >
          {hasChildren ? (isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />) : <span className="w-3.5" />}
        </button>
        <CategoryIcon name={node.icon} color={node.color} size={14} className="!rounded-lg !h-8 !w-8" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-ink-900 dark:text-ink-100 truncate">{node.display_name ?? node.name}</span>
            {node.is_pinned && <Star size={12} className="text-amber-500 fill-amber-500" />}
            {node.is_system && <Badge tone="brand">Système</Badge>}
          </div>
          <StatsRow cat={node} />
        </div>
        <CategoryRowMenu cat={node} actions={actions} />
      </motion.div>
      <AnimatePresence>
        {hasChildren && isExpanded && node.children.map((child) => (
          <TreeNode key={child.id} node={child} expanded={expanded} toggle={toggle} actions={actions} />
        ))}
      </AnimatePresence>
    </div>
  );
}

export function CategoryTreeView({ categories, tree, ...actions }: SharedProps & { tree: CategoryTreeNode[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(categories.map((c) => c.id)));

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); actions.onDragOver?.(e, 'root'); }}
      onDrop={() => actions.onDrop?.(null)}
      className={actions.dragOverId === 'root' ? 'ring-2 ring-brand-500/30 rounded-xl' : ''}
    >
      {tree.map((node) => (
        <TreeNode key={node.id} node={node} expanded={expanded} toggle={toggle} actions={actions} />
      ))}
    </div>
  );
}

export function CategoryCardsView({ categories, ...actions }: SharedProps) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
      <AnimatePresence>
        {categories.map((cat) => (
          <motion.div
            key={cat.id}
            layout
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            draggable={!!actions.onDragStart}
            onDragStart={() => actions.onDragStart?.(cat.id)}
            onDragOver={(e) => actions.onDragOver?.(e, cat.id)}
            onDrop={() => actions.onDrop?.(cat.id)}
            className={`group relative rounded-2xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 p-5 hover:shadow-card-lg transition ${
              actions.dragOverId === cat.id ? 'ring-2 ring-brand-500' : ''
            }`}
            style={{ borderTopColor: cat.color, borderTopWidth: 3 }}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <CategoryIcon name={cat.icon} color={cat.color} />
              <div className="flex items-center gap-1">
                {cat.is_pinned && <Star size={14} className="text-amber-500 fill-amber-500" />}
                <CategoryRowMenu cat={cat} actions={actions} />
              </div>
            </div>
            <h3 className="font-semibold text-ink-900 dark:text-ink-100 mb-1">{cat.display_name ?? cat.name}</h3>
            <p className="text-sm text-ink-500 dark:text-ink-400 line-clamp-2 min-h-[2.5rem]">{cat.description || 'Aucune description'}</p>
            <div className="mt-4 pt-3 border-t border-ink-100 dark:border-ink-800">
              <StatsRow cat={cat} />
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
