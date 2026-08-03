import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Building2, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { supabase } from '@/lib/supabase';
import { TRIAL_DAYS } from '@/lib/types';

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

export function RegisterPage() {
  const { signUp, signIn } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [mutuelleName, setMutuelleName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (!mutuelleName.trim()) {
      setError('Veuillez indiquer le nom de votre mutuelle.');
      return;
    }
    setLoading(true);

    // 1. Sign up the user as mutuelle_admin
    const { error: signUpError } = await signUp(email.trim(), password, fullName.trim(), 'mutuelle_admin');
    if (signUpError) {
      setLoading(false);
      setError(signUpError);
      return;
    }

    // 2. Sign in to get the session (auto-confirm is on)
    const { error: signInError } = await signIn(email.trim(), password);
    if (signInError) {
      setLoading(false);
      setError(signInError);
      return;
    }

    // 3. Create the mutuelle + link profile
    const slug = slugify(mutuelleName);
    const linkSlug = `${slug}-${randomSlug()}`;
    const { data, error: mutErr } =
    await supabase.functions.invoke("create-mutuelle", {
      body: {
        name: mutuelleName,
        slug,
        custom_link_slug: linkSlug,
        email: email.trim(),
      },
    });
  
  if (mutErr) {
    setLoading(false);
    setError(mutErr.message);
    return;
  }
  
  const mutuelle = data.mutuelle;
   
    if (mutErr || !mutuelle) {
      setLoading(false);
      setError("Le compte est créé mais la création de l'espace mutuelle a échoué. Contactez le support.");
      return;
    }

    // Link the newly-created profile to the mutuelle
    
    // 4. Create a trial subscription (7 days)
    const trialEnd = trialEndDate();
    

    setLoading(false);
    toast.push({ tone: 'success', title: 'Espace créé !', message: `Votre essai de ${TRIAL_DAYS} jours a démarré.` });
    navigate('/app');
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

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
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
              <Input
                label="Mot de passe"
                type="password"
                name="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 caractères"
                leftIcon={<Lock size={18} />}
                hint="8 caractères minimum"
              />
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
