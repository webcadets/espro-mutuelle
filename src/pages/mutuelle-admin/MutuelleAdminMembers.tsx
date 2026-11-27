import { useEffect, useState, useCallback } from 'react';
import { Users, Plus, Search, Mail, Ban, CheckCircle2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { ImportWizard } from '@/components/import/ImportWizard';
import { mutualistImportDefinition } from '@/lib/import-definitions/mutualistImportDefinition';
import { formatDate } from '@/lib/subscription';
import { roleLabel, type UserRole, type Profile } from '@/lib/types';

export function MutuelleAdminMembers() {
  const { profile } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Profile[]>([]);
  const [query, setQuery] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'mutualist' as UserRole });
  const [saving, setSaving] = useState(false);

  const mutuelleId = profile?.mutuelle_id;

  const load = useCallback(async () => {
    if (!mutuelleId) return;
    setLoading(true);
    const { data } = await supabase.from('profiles').select('*').eq('mutuelle_id', mutuelleId).order('created_at', { ascending: false });
    setMembers((data as Profile[]) ?? []);
    setLoading(false);
  }, [mutuelleId]);

  useEffect(() => { load(); }, [load]);

  const filtered = members.filter((m) => {
    const q = query.toLowerCase();
    return (m.full_name ?? '').toLowerCase().includes(q);
  });

  const invite = async () => {
    if (!mutuelleId) return;
    if (!form.email.trim() || !form.password || form.password.length < 8) {
      toast.push({ tone: 'error', title: 'E-mail et mot de passe (8+ caractères) requis' });
      return;
    }
    setSaving(true);
    // Create the auth user via signUp, then link profile to the mutuelle
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: { full_name: form.full_name, role: form.role } },
    });
    if (error) {
      toast.push({ tone: 'error', title: 'Erreur', message: error.message });
      setSaving(false);
      return;
    }
    if (data.user) {
      await supabase.from('profiles').update({ mutuelle_id: mutuelleId, role: form.role, full_name: form.full_name }).eq('id', data.user.id);
      await supabase.from('activity_log').insert({ mutuelle_id: mutuelleId, actor_id: profile?.id, action: 'member_invite', details: { email: form.email, role: form.role } });
    }
    toast.push({ tone: 'success', title: 'Membre ajouté', message: `${form.full_name || form.email} peut maintenant se connecter.` });
    setSaving(false);
    setInviteOpen(false);
    setForm({ full_name: '', email: '', password: '', role: 'mutualist' });
    load();
  };

  const toggleActive = async (m: Profile) => {
    if (m.role === 'mutualist' && m.is_active && !window.confirm('Désactiver l’accès de ce mutualiste ?')) return;
    const { error } = await supabase.from('profiles').update({ is_active: !m.is_active }).eq('id', m.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else toast.push({ tone: 'success', title: m.is_active ? 'Membre désactivé' : 'Membre activé' });
    load();
  };

  if (loading) return <PageLoader label="Chargement des membres…" />;

  return (
    <div>
      <PageHeader
        title="Membres"
        description="Gérez les mutualistes et agents de votre mutuelle."
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" leftIcon={<Upload size={18} />} onClick={() => setImportOpen(true)}>Importer</Button>
            <Button leftIcon={<Plus size={18} />} onClick={() => setInviteOpen(true)}>Ajouter un membre</Button>
          </div>
        }
      />

      <Card className="mb-4 p-4">
        <Input leftIcon={<Search size={18} />} placeholder="Rechercher un membre…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users size={24} />}
            title="Aucun membre"
            description={query ? 'Aucun résultat.' : 'Ajoutez vos mutualistes pour qu’ils accèdent à l’IA.'}
            action={<Button leftIcon={<Plus size={18} />} onClick={() => setInviteOpen(true)}>Ajouter un membre</Button>}
          />
        ) : (
          <div className="divide-y divide-ink-100">
            {filtered.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-4 hover:bg-ink-50/50 gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {(m.full_name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{m.full_name || 'Sans nom'}</p>
                    <p className="text-xs text-ink-400 truncate">Depuis {formatDate(m.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={m.role === 'mutuelle_admin' ? 'brand' : m.role === 'support_agent' ? 'info' : 'neutral'}>
                    {roleLabel(m.role)}
                  </Badge>
                  <Badge tone={m.is_active ? 'success' : 'danger'} dot>{m.is_active ? 'Actif' : 'Désactivé'}</Badge>
                  {m.role === 'mutualist' && (
                    <Button variant="ghost" size="icon" onClick={() => toggleActive(m)} aria-label={m.is_active ? 'Désactiver' : 'Réactiver'}>
                      {m.is_active ? <Ban size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-emerald-600" />}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Ajouter un membre"
        description="Il recevra ses identifiants pour se connecter à l'espace mutualiste."
        footer={<><Button variant="ghost" onClick={() => setInviteOpen(false)}>Annuler</Button><Button loading={saving} leftIcon={<Mail size={16} />} onClick={invite}>Créer le compte</Button></>}
      >
        <div className="space-y-4">
          <Input label="Nom complet" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Awa Diop" />
          <Input label="Adresse e-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="awa@mutuelle.org" />
          <Input label="Mot de passe temporaire" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="8 caractères minimum" />
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-1.5">Rôle</label>
            <select
              className="w-full h-11 px-4 rounded-xl border border-ink-200 bg-white text-ink-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
            >
              <option value="mutualist">Mutualiste</option>
              <option value="support_agent">Agent support</option>
            </select>
          </div>
        </div>
      </Modal>

      <ImportWizard
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onComplete={load}
        completeLabel="Voir les membres"
        title="Importer des mutualistes"
        description="Sélectionnez un fichier Excel ou CSV pour commencer l’import."
        importType="members"
        acceptedFormats={['.xlsx', '.csv']}
        steps={['Sélection', 'Prévisualisation', 'Validation', 'Import', 'Résultat']}
        definition={mutualistImportDefinition}
      />
    </div>
  );
}
