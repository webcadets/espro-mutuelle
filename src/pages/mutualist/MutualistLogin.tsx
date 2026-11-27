import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { Logo } from '@/components/ui/Logo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { getAccessibleButtonBackground } from '@/lib/branding/colorContrast';

interface MutualistLoginProps {
  mutuelleName: string;
  slug: string;
  logoUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
}

const RESET_REQUEST_MESSAGE = 'Si cette adresse e-mail correspond à un compte mutualiste, un lien de réinitialisation vous sera envoyé.';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_LOGIN_ERROR = 'Identifiant ou code provisoire incorrect.';

export function MutualistLogin({ mutuelleName, slug, logoUrl, primaryColor, secondaryColor }: MutualistLoginProps) {
  const buttonBackground = getAccessibleButtonBackground(primaryColor);
  const { signIn } = useAuth();
  const [recovering, setRecovering] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const trimmedIdentifier = identifier.trim();
    let email = trimmedIdentifier;

    if (!emailPattern.test(trimmedIdentifier)) {
      const { data, error: resolveError } = await supabase.functions.invoke<{ email?: string }>('resolve-mutualist-login', {
        body: { slug, identifier: trimmedIdentifier },
      });
      if (resolveError || !data?.email) {
        setLoading(false);
        setError(GENERIC_LOGIN_ERROR);
        return;
      }
      email = data.email;
    }

    const result = await signIn(email, password);
    setLoading(false);
    if (result.error) setError(GENERIC_LOGIN_ERROR);
  };

  const handleResetRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: `${window.location.origin}/m/${slug}/reset-password`,
      });
      if (resetError) {
        console.error('Password reset error:', resetError);
        setError(resetError.message);
        return;
      }
      setResetRequested(true);
    } catch {
      const message = 'Une erreur est survenue lors de la demande de réinitialisation.';
      console.error('Password reset error:', message);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <header className="h-16 glass border-b border-ink-200/70 flex items-center px-4 lg:px-8">
        <Link to="/"><Logo size="sm" /></Link>
      </header>
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-ink-200/70 card-shadow p-8 animate-fade-in">
          <div
            className="h-14 w-14 rounded-2xl flex items-center justify-center mb-5 overflow-hidden"
            style={{ backgroundColor: primaryColor ? `${primaryColor}1A` : undefined, border: secondaryColor ? `2px solid ${secondaryColor}33` : undefined }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={`Logo ${mutuelleName}`} className="h-full w-full object-cover" />
            ) : (
              <Building2 size={26} style={{ color: primaryColor }} className={primaryColor ? undefined : 'text-brand-600'} />
            )}
          </div>
          <h1 className="font-display font-extrabold text-2xl text-ink-900">Connexion mutualiste</h1>
          <p className="mt-2 text-sm text-ink-500">Accédez à l'espace de {mutuelleName}.</p>

          {recovering ? (
            <>
              <h2 className="mt-7 font-semibold text-ink-900">Mot de passe oublié ?</h2>
              {error && (
                <div className="mt-4 flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              {resetRequested ? (
                <p className="mt-3 text-sm text-ink-500">{RESET_REQUEST_MESSAGE}</p>
              ) : (
                <form onSubmit={handleResetRequest} className="mt-4 space-y-4" autoComplete="on">
                  <p className="text-sm text-ink-500">La réinitialisation se fait par e-mail. Saisissez votre adresse e-mail.</p>
                  <Input
                    label="Adresse e-mail"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={resetEmail}
                    onChange={(event) => setResetEmail(event.target.value)}
                    placeholder="vous@mutuelle.org"
                    leftIcon={<Mail size={18} />}
                  />
                  <Button type="submit" className="w-full" size="lg" loading={loading} rightIcon={<ArrowRight size={18} />} style={buttonBackground ? { backgroundColor: buttonBackground, color: '#ffffff' } : undefined}>
                    Envoyer le lien de réinitialisation
                  </Button>
                </form>
              )}
              <button type="button" onClick={() => { setRecovering(false); setResetRequested(false); setError(null); }} className="mt-5 text-sm font-semibold hover:opacity-80" style={{ color: primaryColor }}>
                Retour à la connexion
              </button>
            </>
          ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4" autoComplete="on">
            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <Input
              label="Téléphone ou e-mail"
              type="text"
              name="identifier"
              autoComplete="username"
              required
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="+237XXXXXXXXX ou vous@mutuelle.org"
              leftIcon={<Mail size={18} />}
            />
            <Input
              label="Code provisoire / mot de passe"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              leftIcon={<Lock size={18} />}
            />
            <Button type="submit" className="w-full" size="lg" loading={loading} rightIcon={<ArrowRight size={18} />} style={buttonBackground ? { backgroundColor: buttonBackground, color: '#ffffff' } : undefined}>
              Se connecter
            </Button>
            <button
              type="button"
              onClick={() => {
                setRecovering(true);
                setError(null);
                setResetEmail(emailPattern.test(identifier.trim()) ? identifier.trim() : '');
              }}
              className="w-full text-sm font-semibold hover:opacity-80"
              style={{ color: primaryColor }}
            >
              Mot de passe oublié ?
            </button>
          </form>
          )}
        </div>
      </main>
    </div>
  );
}
