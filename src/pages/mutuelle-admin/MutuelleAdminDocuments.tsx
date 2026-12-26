import { useEffect, useState, useCallback } from 'react';
import {
  FileText, Upload, Plus, Search, FolderTree, Download, Trash2, Edit3, File,
  MoreVertical, Tag,
} from 'lucide-react';
import { supabase, STORAGE_BUCKET } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/subscription';
import type { DocumentItem, Category, DocumentStatus } from '@/lib/types';
import { slugify } from '@/lib/documentCategories';

const ACCEPTED = '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.csv,.ppt,.pptx';
const INDEX_LABELS: Record<string, string> = { pending: 'En attente', processing: 'Indexation en cours', completed: 'Indexé', failed: 'Échec', skipped: 'Non indexé' };

export function MutuelleAdminDocuments() {
  const { profile } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', description: '' });
  const [uploading, setUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({ title: '', category_id: '', status: 'published' as DocumentStatus, tags: '' });
  const [file, setFile] = useState<File | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const mutuelleId = profile?.mutuelle_id;

  const load = useCallback(async () => {
    if (!mutuelleId) {
      setDocuments([]);
      setCategories([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const [d, c] = await Promise.all([
      supabase.from('documents').select('*, category:document_categories!documents_category_id_fkey(*)').eq('mutuelle_id', mutuelleId).order('created_at', { ascending: false }),
      supabase.from('document_categories').select('*').eq('mutuelle_id', mutuelleId).order('name'),
    ]);

    if (d.error) {
      toast.push({
        tone: 'error',
        title: 'Erreur de chargement',
        message: 'Impossible de charger les documents.',
      });
      setDocuments([]);
    } else {
      setDocuments((d.data as DocumentItem[]) ?? []);
    }

    if (c.error) {
      toast.push({
        tone: 'error',
        title: 'Erreur de chargement',
        message: 'Impossible de charger les catégories.',
      });
      setCategories([]);
    } else {
      setCategories((c.data as Category[]) ?? []);
    }

    setLoading(false);
  }, [mutuelleId]);

  useEffect(() => { load(); }, [load]);

  const filtered = documents.filter((d) => {
    const matchesQuery = d.title.toLowerCase().includes(query.toLowerCase());
    const matchesCat = catFilter === 'all' || d.category_id === catFilter;
    return matchesQuery && matchesCat;
  });

  const createCategory = async () => {
    if (!mutuelleId || !newCat.name.trim()) return;
    const { error } = await supabase.from('document_categories').insert({
      mutuelle_id: mutuelleId,
      name: newCat.name.trim(),
      slug: slugify(newCat.name.trim()),
      description: newCat.description || null,
      is_system: false,
    });
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else { toast.push({ tone: 'success', title: 'Catégorie créée' }); setCatModalOpen(false); setNewCat({ name: '', description: '' }); load(); }
  };

  const doUpload = async () => {
    if (!mutuelleId || !file || !uploadForm.title.trim()) {
      toast.push({ tone: 'error', title: 'Titre et fichier requis' });
      return;
    }
    const extension = '.' + (file.name.split('.').pop() ?? '').toLowerCase();
    if (!ACCEPTED.split(',').includes(extension) || file.size === 0 || file.size > 25 * 1024 * 1024) {
      toast.push({ tone: 'error', title: 'Format non pris en charge, fichier vide ou supérieur à 25 Mio.' });
      return;
    }
    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `${mutuelleId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: false });
    if (upErr) {
      toast.push({ tone: 'error', title: 'Upload échoué', message: upErr.message });
      setUploading(false);
      return;
    }
    const { error: dbErr } = await supabase.from('documents').insert({
      mutuelle_id: mutuelleId,
      category_id: uploadForm.category_id || null,
      title: uploadForm.title.trim(),
      file_path: path,
      file_type: file.type || ext || null,
      file_size: file.size,
      status: uploadForm.status,
      tags: uploadForm.tags ? uploadForm.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      uploaded_by: profile?.id,
    });
    if (dbErr) toast.push({ tone: 'error', title: 'Erreur', message: dbErr.message });
    else {
      await supabase.from('activity_log').insert({ mutuelle_id: mutuelleId, actor_id: profile?.id, action: 'document_upload', details: { title: uploadForm.title } });
      toast.push({ tone: 'success', title: 'Document ajouté' });
      setUploadOpen(false);
      setUploadForm({ title: '', category_id: '', status: 'published', tags: '' });
      setFile(null);
      load();
    }
    setUploading(false);
  };

  const deleteDoc = async (doc: DocumentItem) => {
    if (!confirm(`Supprimer « ${doc.title} » ? Le fichier sera retiré mais l'action restera tracée.`)) return;
    await supabase.storage.from(STORAGE_BUCKET).remove([doc.file_path]);
    await supabase.from('documents').delete().eq('id', doc.id);
    await supabase.from('activity_log').insert({ mutuelle_id: doc.mutuelle_id, actor_id: profile?.id, action: 'document_delete', details: { title: doc.title, file_path: doc.file_path } });
    toast.push({ tone: 'success', title: 'Document supprimé', message: 'Action tracée dans le journal.' });
    setMenuOpen(null);
    load();
  };

  const downloadDoc = async (doc: DocumentItem) => {
    const { data, error } = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(doc.file_path, 300);
    if (error || !data) { toast.push({ tone: 'error', title: 'Téléchargement impossible' }); return; }
    window.open(data.signedUrl, '_blank');
  };

  const toggleStatus = async (doc: DocumentItem) => {
    const next: DocumentStatus = doc.status === 'published' ? 'archived' : 'published';
    const { error } = await supabase.from('documents').update({ status: next }).eq('id', doc.id);
    if (error) { toast.push({ tone: 'error', title: 'Modification impossible', message: error.message }); return; }
    setMenuOpen(null);
    load();
  };

  const retryIndex = async (doc: DocumentItem) => {
    const { data, error } = await supabase.rpc('rag_retry_document', { p_document_id: doc.id });
    if (error || data !== true) {
      toast.push({ tone: 'error', title: 'Relance impossible', message: 'Vérifiez le statut et vos droits.' });
    } else {
      toast.push({ tone: 'success', title: 'Document remis en attente' });
    }
    setMenuOpen(null);
    load();
  };

  if (loading) return <PageLoader label="Chargement des documents…" />;

  return (
    <div>
      <PageHeader
        title="Documents"
        description="Uploadez et organisez les documents de votre mutuelle."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={load}>Actualiser</Button>
            <Button variant="outline" leftIcon={<FolderTree size={16} />} onClick={() => setCatModalOpen(true)}>Catégories</Button>
            <Button leftIcon={<Upload size={16} />} onClick={() => setUploadOpen(true)}>Ajouter</Button>
          </div>
        }
      />

      <Card className="mb-4 p-4 grid sm:grid-cols-2 gap-3">
        <Input leftIcon={<Search size={18} />} placeholder="Rechercher un document…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">Toutes les catégories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title="Aucun document"
            description={query ? 'Aucun résultat.' : 'Ajoutez votre premier document pour permettre à l’IA de répondre.'}
            action={<Button leftIcon={<Upload size={18} />} onClick={() => setUploadOpen(true)}>Ajouter un document</Button>}
          />
        ) : (
          <div className="divide-y divide-ink-100">
            {filtered.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between p-4 hover:bg-ink-50/50 gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-ink-100 flex items-center justify-center shrink-0">
                    <File size={18} className="text-ink-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{doc.title}</p>
                    <p className="text-xs text-ink-400 truncate">
                      {doc.category?.name ?? 'Sans catégorie'} · {doc.file_type ?? 'fichier'} · {formatDate(doc.created_at)}
                    </p>
                    <p className="text-xs mt-1 text-ink-600">IA : {doc.status !== 'published' ? 'Non publié' : INDEX_LABELS[doc.ingestion_status ?? ''] ?? 'État inconnu'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={doc.status === 'published' ? 'success' : doc.status === 'archived' ? 'neutral' : 'warning'} dot>
                    {doc.status}
                  </Badge>
                  {doc.tags.length > 0 && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-xs text-ink-400"><Tag size={12} />{doc.tags.length}</span>
                  )}
                  <div className="relative">
                    <Button variant="ghost" size="icon" onClick={() => setMenuOpen(menuOpen === doc.id ? null : doc.id)} aria-label="Actions">
                      <MoreVertical size={16} />
                    </Button>
                    {menuOpen === doc.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                        <div className="absolute right-0 mt-1 w-44 bg-white rounded-xl shadow-card-lg border border-ink-200 z-20 animate-fade-in overflow-hidden">
                          <button onClick={() => downloadDoc(doc)} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 hover:bg-ink-50"><Download size={14} /> Télécharger</button>
                          <button onClick={() => toggleStatus(doc)} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 hover:bg-ink-50"><Edit3 size={14} /> {doc.status === 'published' ? 'Archiver' : 'Publier'}</button>
                          {doc.status === "published" && doc.ingestion_status === "failed" && <button onClick={() => retryIndex(doc)} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-ink-700 hover:bg-ink-50">Relancer l’indexation</button>}
                          <button onClick={() => deleteDoc(doc)} className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-600 hover:bg-red-50"><Trash2 size={14} /> Supprimer</button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Upload modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Ajouter un document"
        description="L'IA utilisera ce document pour répondre aux mutualistes."
        footer={<><Button variant="ghost" onClick={() => setUploadOpen(false)}>Annuler</Button><Button loading={uploading} leftIcon={<Upload size={16} />} onClick={doUpload}>Uploader</Button></>}
      >
        <div className="space-y-4">
          <Input label="Titre" value={uploadForm.title} onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })} placeholder="Règlement intérieur 2025" />
          <Select label="Catégorie" value={uploadForm.category_id} onChange={(e) => setUploadForm({ ...uploadForm, category_id: e.target.value })}>
            <option value="">Sans catégorie</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select label="Statut" value={uploadForm.status} onChange={(e) => setUploadForm({ ...uploadForm, status: e.target.value as DocumentStatus })}>
            <option value="published">Publié</option>
            <option value="draft">Brouillon</option>
          </Select>
          <Input label="Tags (séparés par des virgules)" value={uploadForm.tags} onChange={(e) => setUploadForm({ ...uploadForm, tags: e.target.value })} placeholder="remboursement, dentaire" />
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1.5">Fichier</label>
            <input
              type="file"
              accept={ACCEPTED}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-ink-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
            />
            {file && <p className="mt-1.5 text-xs text-ink-400">{file.name} — {(file.size / 1024).toFixed(0)} Ko</p>}
          </div>
        </div>
      </Modal>

      {/* Category modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Catégories"
        description="Organisez vos documents par dossiers."
        footer={<><Button variant="ghost" onClick={() => setCatModalOpen(false)}>Fermer</Button><Button leftIcon={<Plus size={16} />} onClick={createCategory}>Ajouter</Button></>}
      >
        <div className="space-y-4">
          <Input label="Nouvelle catégorie" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="Règlements" />
          <Input label="Description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} />
          <div className="pt-3 border-t border-ink-100">
            <p className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2">Existantes</p>
            {categories.length === 0 ? <p className="text-sm text-ink-400">Aucune catégorie.</p> : (
              <div className="space-y-1.5">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-ink-50">
                    <span className="text-sm text-ink-700">{c.name}</span>
                    <Badge tone="neutral">{documents.filter((d) => d.category_id === c.id).length} doc(s)</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
