import { useEffect, useState } from 'react';
import { Save, Building2, Link as LinkIcon, Mail, Phone, ImageOff, ImagePlus, Wand2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { supabase, STORAGE_BUCKET } from '@/lib/supabase';
import { PageHeader } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { extractDominantColors, type DetectedLogoColors } from '@/lib/branding/colorExtraction';

const MAX_LOGO_SIZE = 2 * 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function logoExtensionForMime(mime: string) {
  const subtype = mime.split('/')[1];
  return subtype === 'jpeg' ? 'jpg' : subtype;
}

export function MutuelleAdminSettings() {
  const { profile, refreshProfile } = useAuth();
  const { mutuelle, refresh } = useMutuelleContext();
  const toast = useToast();
  const [mutForm, setMutForm] = useState({
    name: '',
    contact_email: '',
    contact_phone: '',
    description: '',
    primary_color: '#0f766e',
    secondary_color: '#0f172a',
  });
  const [profileForm, setProfileForm] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '' });
  const [savingMut, setSavingMut] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [pendingLogoPreviewUrl, setPendingLogoPreviewUrl] = useState<string | null>(null);
  const [pendingLogoPath, setPendingLogoPath] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [detectedColors, setDetectedColors] = useState<DetectedLogoColors | null>(null);

  // Le contexte charge la mutuelle de façon asynchrone : on synchronise le formulaire dès que les données réelles arrivent.
  useEffect(() => {
    if (!mutuelle) return;
    setMutForm({
      name: mutuelle.name ?? '',
      contact_email: mutuelle.contact_email ?? '',
      contact_phone: mutuelle.contact_phone ?? '',
      description: mutuelle.description ?? '',
      primary_color: mutuelle.primary_color ?? '#0f766e',
      secondary_color: mutuelle.secondary_color ?? '#0f172a',
    });
  }, [mutuelle]);

  useEffect(() => {
    if (!profile) return;
    setProfileForm({ full_name: profile.full_name ?? '', phone: profile.phone ?? '' });
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    if (!mutuelle?.logo_url) {
      setLogoUrl(null);
      return;
    }
    supabase.storage.from(STORAGE_BUCKET).createSignedUrl(mutuelle.logo_url, 300).then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        console.error('logo signed url error', error);
        setLogoUrl(null);
        return;
      }
      setLogoUrl(data?.signedUrl ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [mutuelle?.logo_url]);

  useEffect(() => {
    if (!pendingLogoFile) {
      setPendingLogoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingLogoFile);
    setPendingLogoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingLogoFile]);

  const link = mutuelle ? `${window.location.origin}/m/${mutuelle.custom_link_slug}` : '';

  const handleLogoChange = async (file: File | undefined) => {
    if (!file || !mutuelle) return;
    if (!LOGO_TYPES.includes(file.type)) {
      toast.push({ tone: 'error', title: 'Logo invalide', message: 'Choisissez une image PNG, JPG/JPEG ou WebP.' });
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      toast.push({ tone: 'error', title: 'Logo invalide', message: 'Le logo ne doit pas dépasser 2 Mo.' });
      return;
    }

    setPendingLogoFile(file);
    setPendingLogoPath(null);
    // Extraction is a proposal only — never applied automatically, the admin must choose explicitly below.
    extractDominantColors(file).then(setDetectedColors);

    setUploadingLogo(true);
    const path = `${mutuelle.id}/branding/logo.${logoExtensionForMime(file.type)}`;
    const { error: uploadError } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
      contentType: file.type,
      upsert: true,
    });
    if (uploadError) {
      console.error('logo upload error', uploadError);
      toast.push({ tone: 'error', title: 'Erreur', message: "L'envoi du logo a échoué." });
      setUploadingLogo(false);
      setPendingLogoFile(null);
      return;
    }
    // If the new logo uses a different extension, drop the previous file so it doesn't linger in storage.
    if (mutuelle.logo_url && mutuelle.logo_url !== path) {
      await supabase.storage.from(STORAGE_BUCKET).remove([mutuelle.logo_url]);
    }
    setPendingLogoPath(path);
    setUploadingLogo(false);
  };

  const applyDetectedColors = () => {
    if (!detectedColors) return;
    setMutForm((current) => ({ ...current, primary_color: detectedColors.primary, secondary_color: detectedColors.secondary }));
    setDetectedColors(null);
  };

  const keepCurrentColors = () => setDetectedColors(null);

  const saveMutuelle = async () => {
    if (!mutuelle) return;
    setSavingMut(true);
    const { error } = await supabase.from('mutuelles').update({
      name: mutForm.name,
      contact_email: mutForm.contact_email || null,
      contact_phone: mutForm.contact_phone || null,
      description: mutForm.description || null,
      primary_color: mutForm.primary_color,
      secondary_color: mutForm.secondary_color,
      logo_url: pendingLogoPath ?? mutuelle.logo_url,
    }).eq('id', mutuelle.id);
    if (error) toast.push({ tone: 'error', title: 'Erreur', message: error.message });
    else {
      toast.push({ tone: 'success', title: 'Paramètres enregistrés' });
      setPendingLogoFile(null);
      setPendingLogoPath(null);
      setDetectedColors(null);
    }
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
            <div className="flex items-center gap-3">
              {pendingLogoPreviewUrl ?? logoUrl ? (
                <img src={pendingLogoPreviewUrl ?? logoUrl ?? undefined} alt={`Logo ${mutuelle?.name ?? ''}`} className="h-14 w-14 rounded-xl object-cover border border-ink-200" />
              ) : (
                <div className="h-14 w-14 rounded-xl border border-dashed border-ink-200 flex items-center justify-center text-ink-300">
                  <ImageOff size={20} />
                </div>
              )}
              <div className="text-sm text-ink-500">
                {pendingLogoFile
                  ? (uploadingLogo ? 'Envoi du logo…' : "Nouveau logo pr\u00eat \u2014 cliquez sur Enregistrer pour l'appliquer.")
                  : (logoUrl ? 'Logo actuel de la mutuelle.' : "Aucun logo n'est configur\u00e9 pour cette mutuelle.")}
              </div>
            </div>
            <div>
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-ink-200 bg-white text-sm text-ink-600 cursor-pointer hover:bg-ink-50">
                <ImagePlus size={16} className="text-ink-400" />
                Modifier le logo
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => handleLogoChange(event.target.files?.[0])} />
              </label>
              <p className="mt-1.5 text-xs text-ink-400">PNG, JPG/JPEG ou WebP · 2 Mo maximum</p>
            </div>
            {detectedColors && (
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <p className="text-xs font-semibold text-ink-700">De nouvelles couleurs ont été détectées dans ce logo.</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-600">
                  <span className="inline-flex items-center gap-1.5"><span className="h-4 w-4 rounded-full border border-ink-200" style={{ backgroundColor: detectedColors.primary }} />Principale {detectedColors.primary.toUpperCase()}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-4 w-4 rounded-full border border-ink-200" style={{ backgroundColor: detectedColors.secondary }} />Secondaire {detectedColors.secondary.toUpperCase()}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3">
                  <button type="button" onClick={applyDetectedColors} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700">
                    <Wand2 size={14} />Utiliser les nouvelles couleurs
                  </button>
                  <button type="button" onClick={keepCurrentColors} className="text-xs font-semibold text-ink-500 hover:text-ink-700">
                    Conserver mes couleurs actuelles
                  </button>
                </div>
              </div>
            )}
            <Input label="Nom" value={mutForm.name} onChange={(e) => setMutForm({ ...mutForm, name: e.target.value })} leftIcon={<Building2 size={18} />} />
            <Input label="E-mail de contact" type="email" value={mutForm.contact_email} onChange={(e) => setMutForm({ ...mutForm, contact_email: e.target.value })} leftIcon={<Mail size={18} />} />
            <Input label="Téléphone" value={mutForm.contact_phone} onChange={(e) => setMutForm({ ...mutForm, contact_phone: e.target.value })} leftIcon={<Phone size={18} />} />
            <Textarea label="Description" rows={3} value={mutForm.description} onChange={(e) => setMutForm({ ...mutForm, description: e.target.value })} />
            <div className="grid grid-cols-2 gap-4">
              <label className="text-sm font-medium text-ink-700">
                Couleur principale
                <input type="color" value={mutForm.primary_color} onChange={(e) => setMutForm({ ...mutForm, primary_color: e.target.value })} className="mt-1 block h-11 w-full cursor-pointer rounded-lg border border-ink-200 bg-white p-1" />
              </label>
              <label className="text-sm font-medium text-ink-700">
                Couleur secondaire
                <input type="color" value={mutForm.secondary_color} onChange={(e) => setMutForm({ ...mutForm, secondary_color: e.target.value })} className="mt-1 block h-11 w-full cursor-pointer rounded-lg border border-ink-200 bg-white p-1" />
              </label>
            </div>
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
