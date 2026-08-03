import { CATEGORY_COLORS, CATEGORY_ICON_NAMES } from '@/lib/documentCategories';
import { CategoryIconSmall } from './CategoryIcon';
import { Input, Select, Textarea } from '@/components/ui/Input';
import type { CategoryDraft } from '@/lib/documentCategories/utils';
import type { DocumentCategory } from '@/lib/types';

interface CategoryFormFieldsProps {
  form: CategoryDraft;
  onChange: (form: CategoryDraft) => void;
  parentOptions: DocumentCategory[];
  isSystem?: boolean;
}

export function CategoryFormFields({ form, onChange, parentOptions, isSystem }: CategoryFormFieldsProps) {
  const set = <K extends keyof CategoryDraft>(key: K, value: CategoryDraft[K]) =>
    onChange({ ...form, [key]: value });

  return (
    <div className="space-y-4">
      <Input
        label="Nom *"
        value={form.name}
        onChange={(e) => set('name', e.target.value)}
        placeholder="Gouvernance"
      />
      <Textarea
        label="Description"
        value={form.description}
        onChange={(e) => set('description', e.target.value)}
        placeholder="Tous les documents concernant…"
        rows={3}
        hint="Utilisée par l'IA pour retrouver les documents."
      />

      <div>
        <label className="block text-sm font-medium text-ink-700 dark:text-ink-200 mb-2">Icône</label>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {CATEGORY_ICON_NAMES.map((icon) => (
            <button
              key={icon}
              type="button"
              onClick={() => set('icon', icon)}
              className={`h-10 w-10 rounded-xl flex items-center justify-center border transition ${
                form.icon === icon
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-950 ring-2 ring-brand-500/30'
                  : 'border-ink-200 dark:border-ink-700 hover:bg-ink-50 dark:hover:bg-ink-800'
              }`}
              title={icon}
            >
              <CategoryIconSmall name={icon} color={form.color} />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-ink-700 dark:text-ink-200 mb-2">Couleur</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => set('color', c.value)}
              className={`h-8 w-8 rounded-full border-2 transition ${
                form.color === c.value ? 'border-ink-900 dark:border-white scale-110' : 'border-transparent'
              }`}
              style={{ backgroundColor: c.value }}
              title={c.label}
            />
          ))}
        </div>
      </div>

      {!isSystem && (
        <Select
          label="Catégorie parente"
          value={form.parent_id ?? ''}
          onChange={(e) => set('parent_id', e.target.value || null)}
        >
          <option value="">Aucune (racine)</option>
          {parentOptions.map((c) => (
            <option key={c.id} value={c.id}>{c.display_name ?? c.name}</option>
          ))}
        </Select>
      )}

      <Input
        label="Ordre d'affichage"
        type="number"
        value={form.order_index}
        onChange={(e) => set('order_index', Number(e.target.value) || 0)}
      />

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm text-ink-700 dark:text-ink-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_visible}
            onChange={(e) => set('is_visible', e.target.checked)}
            className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          Visible
        </label>
        <label className="flex items-center gap-2 text-sm text-ink-700 dark:text-ink-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => set('is_active', e.target.checked)}
            className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          Active
        </label>
      </div>
    </div>
  );
}

export const emptyCategoryDraft = (order = 0, parentId: string | null = null): CategoryDraft => ({
  name: '',
  description: '',
  icon: 'Folder',
  color: '#14b8a6',
  parent_id: parentId,
  order_index: order,
  is_visible: true,
  is_active: true,
});
