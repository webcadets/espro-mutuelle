import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Building2, MessageSquare, FileText, History, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { MutualistBrandMark } from '@/components/mutualist/MutualistBrandMark';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';

interface NavItem { to: string; label: string; icon: typeof Building2; }

export function MutualistNav({ children }: { children: React.ReactNode }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  const { mutuelle, subState, logoUrl } = useMutuelleContext();
  const theme = buildMutualistTheme(mutuelle?.primary_color, mutuelle?.secondary_color);
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate(`/m/${slug ?? ''}`);
    } catch (error) {
      toast.push({
        tone: 'error',
        title: 'Déconnexion impossible',
        message: (error as Error).message || 'Une erreur est survenue. Réessayez.',
      });
      setSigningOut(false);
    }
  };

  // If the logged-in user's mutuelle doesn't match the slug, still render but
  // data hooks will scope to the user's own mutuelle.
  const nav: NavItem[] = [
    { to: `/m/${slug}/home`, label: 'Accueil', icon: Building2 },
    { to: `/m/${slug}/chat`, label: 'Question à l’IA', icon: MessageSquare },
    { to: `/m/${slug}/documents`, label: 'Documents', icon: FileText },
    { to: `/m/${slug}/history`, label: 'Mes conversations', icon: History },
  ];

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <header className="h-16 glass border-b border-ink-200/70 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <MutualistBrandMark mutuelle={mutuelle} logoUrl={logoUrl} homeHref={`/m/${slug}/home`} />
        </div>
        <div className="flex items-center gap-2">
          {subState && <Badge tone={subState.tone === 'success' ? 'success' : subState.tone === 'warning' ? 'warning' : 'danger'} dot>{subState.label}</Badge>}
          {profile && <span className="hidden sm:block text-sm text-ink-600">{profile.full_name}</span>}
        </div>
      </header>

      {/* Mobile nav */}
      <nav className="md:hidden flex items-center gap-1 overflow-x-auto px-3 py-2 bg-white border-b border-ink-200/70">
        {nav.map((n) => {
          const active = window.location.hash.includes(n.to);
          return (
            <Link
              key={n.to}
              to={n.to}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition"
              style={active ? { backgroundColor: theme.primaryPale, color: theme.primary } : undefined}
            >
              <n.icon size={16} className={active ? undefined : 'text-ink-500'} style={active ? { color: theme.primary } : undefined} /> {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex-1 flex max-w-7xl mx-auto w-full">
        {/* Sidebar */}
        <aside className="hidden md:flex w-56 shrink-0 flex-col border-r border-ink-200/70 bg-white p-3">
          <nav className="space-y-0.5">
            {nav.map((n) => {
              const active = window.location.hash.includes(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${active ? '' : 'text-ink-600 hover:bg-ink-50'}`}
                  style={active ? { backgroundColor: theme.primaryPale, color: theme.primary } : undefined}
                >
                  <n.icon size={18} className={active ? undefined : 'text-ink-400'} style={active ? { color: theme.primary } : undefined} />
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="mt-auto flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-900 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogOut size={18} className="text-ink-400" />
            {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </aside>

        <main className="flex-1 p-4 lg:p-8 min-w-0 animate-fade-in">{children}</main>
      </div>
    </div>
  );
}

// re-export for convenience
export { useNavigate };
