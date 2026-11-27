import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, User, Building2, ArrowRight, AlertCircle, CheckCircle2, ImagePlus, Palette, Wand2 } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { supabase } from '@/lib/supabase';
import { TRIAL_DAYS } from '@/lib/types';
import { extractDominantColors, type DetectedLogoColors } from '@/lib/branding/colorExtraction';
import { getAccessibleButtonBackground } from '@/lib/branding/colorContrast';

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function randomSlug(): string {
  return Math.random().toString(36).slice(2, 10);
}

const MAX_LOGO_SIZE = 2 * 1024 * 1024;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture du logo impossible.'));
    reader.readAsDataURL(file);
  });
}

// supabase.functions.invoke() leaves `data` null and puts the real JSON body in `error.context`
// (a Response) when the Edge Function returns a non-2xx status; extract the business message from it.
async function extractFunctionErrorDetails(invocationError: unknown): Promise<{ status: number | null; message: string }> {
  const context = (invocationError as { context?: unknown } | null)?.context;
  if (!(context instanceof Response)) return { status: null, message: '' };

  try {
    // clone() avoids consuming the original Response body for any other consumer.
    const body = await context.clone().json();
    return { status: context.status, message: typeof body?.error === 'string' ? body.error : '' };
  } catch {
    return { status: context.status, message: '' };
  }
}

// The backend returns this business rule via a 409 whose message mentions the admin e-mail already in use.
// Matches both the currently deployed wording ("Un compte existe déjà pour cette adresse e-mail.")
// and alternate phrasings ("déjà utilisée" / "déjà associée") so the toast fires regardless of the exact deployed copy.
function isDuplicateAdminEmailMessage(message: string): boolean {
  return /adresse e-mail/i.test(message) && /(existe déjà|déjà utilisée|déjà associée)/i.test(message);
}

export function RegisterPage() {
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [mutuelleName, setMutuelleName] = useState('');
  const [email, setEmail] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#0f766e');
  const [secondaryColor, setSecondaryColor] = useState('#0f172a');
  const [detectedColors, setDetectedColors] = useState<DetectedLogoColors | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(logoFile);
    setLogoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [logoFile]);

  const handleLogoChange = (file: File | undefined) => {
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) {
      setError('Le logo doit être au format PNG, JPG/JPEG ou WebP.');
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      setError('Le logo ne doit pas dépasser 2 Mo.');
      return;
    }
    setError(null);
    setLogoFile(file);
    setDetectedColors(null);
    // Extraction is a proposal only — never applied automatically, the admin must click "Utiliser les couleurs du logo".
    extractDominantColors(file).then(setDetectedColors);
  };

  const applyDetectedColors = () => {
    if (!detectedColors) return;
    setPrimaryColor(detectedColors.primary);
    setSecondaryColor(detectedColors.secondary);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedFullName = fullName.trim();
    const trimmedMutuelleName = mutuelleName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedFullName) {
      setError('Veuillez indiquer votre nom complet.');
      return;
    }

    if (!trimmedMutuelleName) {
      setError('Veuillez indiquer le nom de votre mutuelle.');
      return;
    }

    if (!trimmedEmail) {
      setError('Veuillez indiquer votre adresse e-mail.');
      return;
    }

    setLoading(true);

    try {
      const slug = slugify(trimmedMutuelleName);
      const linkSlug = `${slug}-${randomSlug()}`;
      const logoDataUrl = logoFile ? await readFileAsDataUrl(logoFile) : null;

      const { data, error: invocationError } = await supabase.functions.invoke('register-mutuelle', {
        body: {
          full_name: trimmedFullName,
          email: trimmedEmail,
          name: trimmedMutuelleName,
          slug,
          custom_link_slug: linkSlug,
          primary_color: primaryColor,
          secondary_color: secondaryColor,
          logo_data_url: logoDataUrl,
        },
      });

      if (invocationError) {
        const { message: backendMessage } = await extractFunctionErrorDetails(invocationError);

        if (isDuplicateAdminEmailMessage(backendMessage)) {
          toast.push({
            tone: 'warning',
            title: 'Adresse e-mail déjà utilisée',
            message: "Cette adresse e-mail est déjà associée à une mutuelle. Vous ne pouvez pas l'utiliser pour créer une nouvelle mutuelle.",
          });
          return;
        }

        setError(backendMessage || 'Impossible de créer votre espace pour le moment.');
        return;
      }

      if (!data?.ok) {
        const backendMessage = typeof data?.error === 'string' ? data.error : '';

        if (isDuplicateAdminEmailMessage(backendMessage)) {
          toast.push({
            tone: 'warning',
            title: 'Adresse e-mail déjà utilisée',
            message: "Cette adresse e-mail est déjà associée à une mutuelle. Vous ne pouvez pas l'utiliser pour créer une nouvelle mutuelle.",
          });
          return;
        }

        setError(backendMessage || 'Impossible de créer votre espace pour le moment.');
        return;
      }

      setSuccess(
        "Votre mutuelle a été créée. Un e-mail de bienvenue a été envoyé à votre adresse avec le lien vers votre espace administrateur.",
      );
      toast.push({
        tone: 'success',
        title: 'Mutuelle créée',
        message: 'Vérifiez votre e-mail pour accéder à votre espace administrateur.',
      });
    } catch (unexpectedError) {
      console.error('register workflow error', unexpectedError);
      setError("Une erreur inattendue est survenue lors de la création de l'espace.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex relative bg-gradient-to-br from-brand-700 to-brand-950 items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 right-10 h-72 w-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-10 left-10 h-72 w-72 bg-accent-300 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-md text-white">
          <h2 className="font-display font-extrabold text-3xl leading-tight">
            Lancez votre mutuelle en 2 minutes.
          </h2>
          <p className="mt-4 text-brand-100">
            Créez votre espace, déposez vos documents et partagez votre lien personnalisé
            à vos mutualistes. L'essai de {TRIAL_DAYS} jours est gratuit.
          </p>
          <div className="mt-8 space-y-3">
            {[
              'Essai gratuit de 7 jours, sans carte bancaire',
              'Lien personnalisé pour vos mutualistes',
              'IA fondée sur vos documents',
              'Période de grâce de 5 jours après expiration',
            ].map((t) => (
              <div key={t} className="flex items-center gap-3 text-brand-50">
                <CheckCircle2 size={20} className="shrink-0" />
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col p-6 lg:p-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex">
            <Logo size="md" />
          </Link>
          <Link to="/login" className="text-sm text-ink-500 hover:text-ink-900">
            Déjà un compte ? <span className="font-semibold text-brand-600">Se connecter</span>
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="font-display font-extrabold text-3xl text-ink-900">Créer mon espace</h1>
            <p className="mt-2 text-ink-500">Inscrivez-vous en tant qu'administrateur de votre mutuelle.</p>

            <form
              onSubmit={handleSubmit}
              className="mt-8 space-y-4"
              autoComplete="on"
              data-lpignore="true"
              data-1p-ignore
              data-bwignore
            >
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
              )}
              <Input
                label="Votre nom complet"
                name="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jean Dupont"
                leftIcon={<User size={18} />}
              />
              <Input
                label="Nom de votre mutuelle"
                name="mutuelleName"
                required
                value={mutuelleName}
                onChange={(e) => setMutuelleName(e.target.value)}
                placeholder="Mutuelle Espro"
                leftIcon={<Building2 size={18} />}
              />
              <Input
                label="Adresse e-mail"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@mutuelle.org"
                leftIcon={<Mail size={18} />}
              />
              <div>
                <label htmlFor="mutuelle-logo" className="block text-sm font-medium text-ink-700 mb-1.5">Logo de la mutuelle</label>
                <label htmlFor="mutuelle-logo" className="flex items-center gap-2 min-h-11 px-4 rounded-xl border border-ink-200 bg-white text-sm text-ink-600 cursor-pointer hover:bg-ink-50">
                  <ImagePlus size={18} className="text-ink-400 shrink-0" />
                  <span className="truncate">{logoFile?.name ?? 'Choisir une image'}</span>
                </label>
                <input id="mutuelle-logo" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => handleLogoChange(event.target.files?.[0])} />
                <p className="mt-1.5 text-xs text-ink-400">PNG, JPG/JPEG ou WebP · 2 Mo maximum</p>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm font-medium text-ink-700">
                  <span className="flex items-center gap-2"><Palette size={16} className="text-ink-400" />Couleur principale</span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-ink-200 bg-white p-1" />
                    <span className="font-mono text-sm text-ink-600">{primaryColor.toUpperCase()}</span>
                  </div>
                </label>
                <label className="block text-sm font-medium text-ink-700">
                  <span className="flex items-center gap-2"><Palette size={16} className="text-ink-400" />Couleur secondaire</span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input type="color" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-ink-200 bg-white p-1" />
                    <span className="font-mono text-sm text-ink-600">{secondaryColor.toUpperCase()}</span>
                  </div>
                </label>
              </div>
              <div className="overflow-hidden rounded-2xl border border-ink-200" style={{ backgroundColor: secondaryColor }}>
                <div className="flex items-center gap-3 p-4" style={{ backgroundColor: getAccessibleButtonBackground(primaryColor) }}>
                  <div className="h-12 w-12 rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0">
                    {logoPreview ? <img src={logoPreview} alt="Aperçu du logo" className="h-full w-full object-contain" /> : <Building2 size={22} className="text-ink-400" />}
                  </div>
                  <span className="font-display font-bold text-white truncate">{mutuelleName.trim() || 'Nom de votre mutuelle'}</span>
                </div>
                <p className="px-4 py-3 text-xs text-white/80">Aperçu de votre identité visuelle</p>
              </div>
              <Button type="submit" className="w-full" size="lg" loading={loading} rightIcon={<ArrowRight size={18} />}>
                Créer mon espace
              </Button>
            </form>
            <p className="mt-6 text-xs text-ink-400 text-center">
              En vous inscrivant, vous acceptez les conditions d'utilisation d'Espro.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
