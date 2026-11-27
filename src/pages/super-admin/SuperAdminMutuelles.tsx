import { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, Search, ExternalLink, Edit3, Ban, CheckCircle2, ImagePlus, Wand2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/subscription';
import type { Mutuelle } from '@/lib/types';
import { extractDominantColors, type DetectedLogoColors } from '@/lib/branding/colorExtraction';
import { getAccessibleButtonBackground } from '@/lib/branding/colorContrast';

function slugify(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
function randomSlug(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function SuperAdminMutuelles() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [mutuelles, setMutuelles] = useState<Mutuelle[]>([]);
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Mutuelle | null>(null);
  const [form, setForm] = useState({ name: '', contact_email: '', contact_phone: '', description: '', admin_email: '', primary_color: '#0f766e', secondary_color: '#0f172a' });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [detectedColors, setDetectedColors] = useState<DetectedLogoColors | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('mutuelles').select('*').order('created_at', { ascending: false });
    setMutuelles((data as Mutuelle[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const filtered = mutuelles.filter((m) =>
    m.name.toLowerCase().includes(query.toLowerCase()) ||
    m.slug.toLowerCase().includes(query.toLowerCase()),
  );

  const openCreate = () => {
    setForm({ name: '', contact_email: '', contact_phone: '', description: '', admin_email: '', primary_color: '#0f766e', secondary_color: '#0f172a' });
    setLogoFile(null);
    setDetectedColors(null);
    setEditing(null);
    setCreateOpen(true);
  };

  const openEdit = (m: Mutuelle) => {
    setForm({ name: m.name, contact_email: m.contact_email ?? '', contact_phone: m.contact_phone ?? '', description: m.description ?? '', admin_email: '', primary_color: m.primary_color ?? '#0f766e', secondary_color: m.secondary_color ?? '#0f172a' });
    setLogoFile(null);
    setDetectedColors(null);
    setEditing(m);
    setCreateOpen(true);
  };

  const handleLogoChange = (file: File | undefined) => {
    setLogoFile(file ?? null);
    setDetectedColors(null);
    if (!file) return;
    // Extraction is a proposal only — never applied automatically, the admin must click "Utiliser les couleurs du logo".
    extractDominantColors(file).then(setDetectedColors);
  };

  const applyDetectedColors = () => {
    if (!detectedColors) return;
    setForm((current) => ({ ...current, primary_color: detectedColors.primary, secondary_color: detectedColors.secondary }));
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast.push({ tone: 'error', title: 'Le nom est requis' });
      return;
    }
    if (!editing && !form.admin_email.trim()) {
      toast.push({ tone: 'error', title: 'L’e-mail de l’administrateur est requis' });
      return;
    }
    setSaving(true);
    if (editing) {
      const { error } = await supabase.from('mutuelles').update({
        name: form.name.trim(),
        contact_email: form.contact_email || null,
        contact_phone: form.contact_phone || null,
        description: form.description || null,
      }).eq('id', editing.id);
      if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
      else toast.push({ tone: 'success', title: 'Mutuelle mise à jour' });
    } else {
      let logoDataUrl: string | null = null;
      if (logoFile) {
        if (!logoFile.type.match(/^image\/(png|jpeg|webp|gif)$/) || logoFile.size > 2 * 1024 * 1024) {
          toast.push({ tone: 'error', title: 'Logo invalide', message: 'Choisissez une image PNG, JPEG, WebP ou GIF de 2 Mo maximum.' });
          setSaving(false);
          return;
        }
        logoDataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Lecture du logo impossible.'));
          reader.readAsDataURL(logoFile);
        });
      }
      const slug = slugify(form.name);
      const linkSlug = `${slug}-${randomSlug()}`;
      const { error } = await supabase.functions.invoke('provision-mutuelle-admin', {
        body: {
          name: form.name.trim(),
          slug,
          custom_link_slug: linkSlug,
          contact_email: form.contact_email || null,
          contact_phone: form.contact_phone || null,
          description: form.description || null,
          primary_color: form.primary_color,
          secondary_color: form.secondary_color,
          logo_data_url: logoDataUrl,
          admin_email: form.admin_email,
        },
      });
      if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
      else toast.push({ tone: 'success', title: 'Mutuelle créée', message: 'Une invitation a été envoyée à l’administrateur.' });
    }
    setSaving(false);
    setCreateOpen(false);
    load();
  };

  const toggleStatus = async (m: Mutuelle) => {
    const newStatus = m.status === 'suspended' ? 'active' : 'suspended';
    const { error } = await supabase.from('mutuelles').update({ status: newStatus }).eq('id', m.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else toast.push({ tone: 'success', title: newStatus === 'active' ? 'Mutuelle réactivée' : 'Mutuelle suspendue' });
    load();
  };

  if (loading) return <PageLoader label="Chargement des mutuelles…" />;

  return (
    <div>
      <PageHeader
        title="Mutuelles"
        description="Gérez les espaces mutuelles de la plateforme."
        action={<Button leftIcon={<Plus size={18} />} onClick={openCreate}>Nouvelle mutuelle</Button>}
      />

      <Card className="mb-4 p-4">
        <Input
          leftIcon={<Search size={18} />}
          placeholder="Rechercher une mutuelle…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Building2 size={24} />}
            title="Aucune mutuelle"
            description={query ? 'Aucun résultat pour cette recherche.' : 'Créez votre première mutuelle.'}
            action={<Button leftIcon={<Plus size={18} />} onClick={openCreate}>Nouvelle mutuelle</Button>}
          />
        ) : (
          <div className="divide-y divide-ink-100">
            {filtered.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-4 hover:bg-ink-50/50 gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
                    <Building2 size={20} className="text-brand-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{m.name}</p>
                    <p className="text-xs text-ink-400 truncate">/{m.custom_link_slug} · Créée le {formatDate(m.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={m.status === 'active' ? 'success' : m.status === 'trial' ? 'warning' : m.status === 'suspended' ? 'danger' : 'neutral'} dot>
                    {m.status}
                  </Badge>
                  <Button variant="ghost" size="icon" onClick={() => openEdit(m)} aria-label="Modifier">
                    <Edit3 size={16} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => toggleStatus(m)} aria-label={m.status === 'suspended' ? 'Réactiver' : 'Suspendre'}>
                    {m.status === 'suspended' ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Ban size={16} className="text-red-500" />}
                  </Button>
                  <a href={`#/m/${m.custom_link_slug}`} target="_blank" rel="noreferrer" className="h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100" aria-label="Ouvrir le lien">
                    <ExternalLink size={16} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editing ? 'Modifier la mutuelle' : 'Nouvelle mutuelle'}
        description={editing ? editing.name : 'Crée un espace isolé avec un lien personnalisé unique.'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Annuler</Button>
            <Button loading={saving} onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Nom de la mutuelle" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Mutuelle Espro" />
          <Input label="E-mail de contact" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} placeholder="contact@mutuelle.org" />
          {!editing && <Input label="E-mail de l’administrateur" type="email" required value={form.admin_email} onChange={(e) => setForm({ ...form, admin_email: e.target.value })} placeholder="administrateur@mutuelle.org" />}
          <Input label="Téléphone" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="+221 …" />
          <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Courte présentation" />
          {!editing && (
            <>
              <div>
                <label className="block text-sm font-medium text-ink-700 mb-1.5">Logo de la mutuelle</label>
                <label className="flex items-center gap-2 h-11 px-4 rounded-xl border border-ink-200 bg-white text-sm text-ink-600 cursor-pointer hover:bg-ink-50">
                  <ImagePlus size={18} className="text-ink-400" />
                  <span className="truncate">{logoFile?.name ?? 'Choisir une image'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(event) => handleLogoChange(event.target.files?.[0])} />
                </label>
              </div>
              {detectedColors && (
                <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                  <p className="text-xs font-semibold text-ink-700">Couleurs détectées automatiquement</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-600">
                    <span className="inline-flex items-center gap-1.5"><span className="h-4 w-4 rounded-full border border-ink-200" style={{ backgroundColor: detectedColors.primary }} />Principale {detectedColors.primary.toUpperCase()}</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-4 w-4 rounded-full border border-ink-200" style={{ backgroundColor: detectedColors.secondary }} />Secondaire {detectedColors.secondary.toUpperCase()}</span>
                  </div>
                  <button type="button" onClick={applyDetectedColors} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700">
                    <Wand2 size={14} />Utiliser les couleurs du logo
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <label className="text-sm font-medium text-ink-700">Couleur principale<input type="color" value={form.primary_color} onChange={(event) => setForm({ ...form, primary_color: event.target.value })} className="mt-1 block h-11 w-full cursor-pointer rounded-lg border border-ink-200 bg-white p-1" /></label>
                <label className="text-sm font-medium text-ink-700">Couleur secondaire<input type="color" value={form.secondary_color} onChange={(event) => setForm({ ...form, secondary_color: event.target.value })} className="mt-1 block h-11 w-full cursor-pointer rounded-lg border border-ink-200 bg-white p-1" /></label>
              </div>
              <div>
                <p className="text-sm font-medium text-ink-700 mb-1.5">Identité visuelle</p>
                <div className="overflow-hidden rounded-2xl border border-ink-200" style={{ backgroundColor: form.secondary_color }}>
                  <div className="flex items-center gap-3 p-4" style={{ backgroundColor: getAccessibleButtonBackground(form.primary_color) }}>
                    <div className="h-11 w-11 rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0">
                      {logoPreviewUrl ? <img src={logoPreviewUrl} alt="Aperçu du logo" className="h-full w-full object-contain" /> : <Building2 size={20} className="text-ink-400" />}
                    </div>
                    <span className="font-display font-bold text-white truncate">{form.name.trim() || 'Nom de la mutuelle'}</span>
                  </div>
                  <p className="px-4 py-3 text-xs text-white/80">Aperçu de l'identité visuelle</p>
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
