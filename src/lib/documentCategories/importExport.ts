import * as XLSX from 'xlsx';
import type { DocumentCategory } from '@/lib/types';
import { buildTree, flattenTree } from './utils';

export interface ImportRow {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  parent?: string;
  order_index?: number;
  is_visible?: boolean;
  is_active?: boolean;
}

export function categoriesToRows(categories: DocumentCategory[]): ImportRow[] {
  const tree = buildTree(categories);
  const flat = flattenTree(tree);
  const nameById = new Map(categories.map((c) => [c.id, c.display_name ?? c.name]));

  return flat.map((c) => ({
    name: c.display_name ?? c.name,
    description: c.description ?? '',
    icon: c.icon,
    color: c.color,
    parent: c.parent_id ? nameById.get(c.parent_id) ?? '' : '',
    order_index: c.order_index,
    is_visible: c.is_visible,
    is_active: c.is_active,
  }));
}

export function exportJSON(categories: DocumentCategory[], filename = 'categories.json') {
  const rows = categoriesToRows(categories);
  downloadBlob(JSON.stringify(rows, null, 2), filename, 'application/json');
}

export function exportCSV(categories: DocumentCategory[], filename = 'categories.csv') {
  const rows = categoriesToRows(categories);
  const headers = ['name', 'description', 'icon', 'color', 'parent', 'order_index', 'is_visible', 'is_active'];
  const csv = [
    headers.join(';'),
    ...rows.map((r) =>
      headers.map((h) => `"${String((r as Record<string, unknown>)[h] ?? '').replace(/"/g, '""')}"`).join(';'),
    ),
  ].join('\n');
  downloadBlob('\uFEFF' + csv, filename, 'text/csv;charset=utf-8');
}

export function exportExcel(categories: DocumentCategory[], filename = 'categories.xlsx') {
  const rows = categoriesToRows(categories);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Catégories');
  XLSX.writeFile(wb, filename);
}

export function exportPDF(categories: DocumentCategory[], title = 'Arborescence documentaire') {
  const tree = buildTree(categories);
  const html = renderTreeHTML(tree, title);
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
}

function renderTreeHTML(nodes: ReturnType<typeof buildTree>, title: string): string {
  const renderNodes = (list: typeof nodes, depth = 0): string =>
    list
      .map(
        (n) => `
      <li style="margin-left:${depth * 20}px; margin-bottom:6px;">
        <strong>${escapeHtml(n.display_name ?? n.name)}</strong>
        ${n.description ? `<br><span style="color:#64748b;font-size:12px">${escapeHtml(n.description)}</span>` : ''}
        ${n.children.length ? `<ul style="list-style:none;padding-left:0">${renderNodes(n.children, depth + 1)}</ul>` : ''}
      </li>`,
      )
      .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
  <style>body{font-family:system-ui,sans-serif;padding:40px;color:#0f172a}h1{font-size:20px}ul{list-style:none;padding:0}</style>
  </head><body><h1>${escapeHtml(title)}</h1><ul>${renderNodes(nodes)}</ul></body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parseImportFile(file: File): Promise<ImportRow[]> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'json') {
    const text = await file.text();
    const data = JSON.parse(text);
    return Array.isArray(data) ? normalizeRows(data) : normalizeRows([data]);
  }
  if (ext === 'csv') {
    const text = await file.text();
    return parseCSV(text);
  }
  if (ext === 'xlsx' || ext === 'xls') {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
    return normalizeRows(data);
  }
  throw new Error('Format non supporté. Utilisez CSV, Excel ou JSON.');
}

function parseCSV(text: string): ImportRow[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.replace(/^"|"$/g, '').trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"'));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = cols[i] ?? ''; });
    return normalizeRow(row);
  });
}

function normalizeRows(data: Record<string, unknown>[]): ImportRow[] {
  return data.map(normalizeRow);
}

function normalizeRow(row: Record<string, unknown>): ImportRow {
  return {
    name: String(row.name ?? row.Nom ?? '').trim(),
    description: String(row.description ?? row.Description ?? '').trim() || undefined,
    icon: String(row.icon ?? row.Icon ?? 'Folder').trim() || 'Folder',
    color: String(row.color ?? row.Couleur ?? '#14b8a6').trim() || '#14b8a6',
    parent: String(row.parent ?? row.Parent ?? '').trim() || undefined,
    order_index: row.order_index != null ? Number(row.order_index) : undefined,
    is_visible: row.is_visible !== false && row.is_visible !== 'false',
    is_active: row.is_active !== false && row.is_active !== 'false',
  };
}

export function importRowsToHierarchy(rows: ImportRow[]): { name: string; parentName: string | null; draft: ImportRow }[] {
  const valid = rows.filter((r) => r.name);
  return valid.map((r) => ({
    name: r.name,
    parentName: r.parent?.trim() || null,
    draft: r,
  }));
}
