import { useState } from 'react';
import { Save, Building2, Link as LinkIcon, Mail, Phone } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

export function MutuelleAdminSettings() {
  const { profile, refreshProfile } = useAuth();
  const { mutuelle, refresh } = useMutuelleContext();
  const toast = useToast();
  const [mutForm, setMutForm] = useState({
    name: mutuelle?.name ?? '',
    contact_email: mutuelle?.contact_email ?? '',
    contact_phone: mutuelle?.contact_phone ?? '',
    description: mutuelle?.description ?? '',
  });
  const [profileForm, setProfileForm] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '' });
  const [savingMut, setSavingMut] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const link = mutuelle ? `${window.location.origin}/m/${mutuelle.custom_link_slug}` : '';

  const saveMutuelle = async () => {
    if (!mutuelle) return;
    setSavingMut(true);
    const { error } = await supabase.from('mutuelles').update({
      name: mutForm.name,
      contact_email: mutForm.contact_email || null,
      contact_phone: mutForm.contact_phone || null,
      description: mutForm.description || null,
    }).eq('id', mutuelle.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else toast.push({ tone: 'success', title: 'Paramètres enregistrés' });
    setSavingMut(false);
    refresh();
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    const { error } = await supabase.from('profiles').update({
      full_name: profileForm.full_name,
      phone: profileForm.phone || null,
    }).eq('id', profile?.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else toast.push({ tone: 'success', title: 'Profil mis à jour' });
    setSavingProfile(false);
    refreshProfile();
  };

  return (
    <div>
      <PageHeader title="Paramètres" description="Configurez votre mutuelle et votre profil." />

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Informations de la mutuelle" subtitle="Visibles par vos mutualistes" />
          <CardBody className="space-y-4">
            <Input label="Nom" value={mutForm.name} onChange={(e) => setMutForm({ ...mutForm, name: e.target.value })} leftIcon={<Building2 size={18} />} />
            <Input label="E-mail de contact" type="email" value={mutForm.contact_email} onChange={(e) => setMutForm({ ...mutForm, contact_email: e.target.value })} leftIcon={<Mail size={18} />} />
            <Input label="Téléphone" value={mutForm.contact_phone} onChange={(e) => setMutForm({ ...mutForm, contact_phone: e.target.value })} leftIcon={<Phone size={18} />} />
            <Textarea label="Description" rows={3} value={mutForm.description} onChange={(e) => setMutForm({ ...mutForm, description: e.target.value })} />
            <Button loading={savingMut} leftIcon={<Save size={16} />} onClick={saveMutuelle}>Enregistrer</Button>
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Lien personnalisé" subtitle="À partager avec vos mutualistes" />
            <CardBody>
              <div className="flex items-center gap-2 bg-ink-50 rounded-xl p-3">
                <LinkIcon size={16} className="text-ink-400 shrink-0" />
                <span className="font-mono text-sm text-ink-700 break-all">{link}</span>
              </div>
              <Button variant="outline" className="w-full mt-3" onClick={() => { navigator.clipboard.writeText(link); toast.push({ tone: 'success', title: 'Lien copié' }); }}>
                Copier le lien
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Mon profil" subtitle="Vos informations personnelles" />
            <CardBody className="space-y-4">
              <Input label="Nom complet" value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
              <Input label="Téléphone" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              <Button loading={savingProfile} leftIcon={<Save size={16} />} onClick={saveProfile}>Mettre à jour</Button>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
