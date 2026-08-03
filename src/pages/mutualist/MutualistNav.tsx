import { useParams, useNavigate, Link } from 'react-router-dom';
import { Building2, MessageSquare, FileText, History } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { Logo } from '@/components/ui/Logo';
import { Badge } from '@/components/ui/Badge';

interface NavItem { to: string; label: string; icon: typeof Building2; }

export function MutualistNav({ children }: { children: React.ReactNode }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { mutuelle, subState } = useMutuelleContext();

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
          <Link to="/"><Logo size="sm" /></Link>
          {mutuelle && (
            <span className="hidden sm:flex items-center gap-1.5 text-sm text-ink-500">
              <span className="text-ink-300">·</span> {mutuelle.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {subState && <Badge tone={subState.tone === 'success' ? 'success' : subState.tone === 'warning' ? 'warning' : 'danger'} dot>{subState.label}</Badge>}
          {profile && <span className="hidden sm:block text-sm text-ink-600">{profile.full_name}</span>}
        </div>
      </header>

      {/* Mobile nav */}
      <nav className="md:hidden flex items-center gap-1 overflow-x-auto px-3 py-2 bg-white border-b border-ink-200/70">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-ink-600 hover:bg-ink-50 whitespace-nowrap">
            <n.icon size={16} /> {n.label}
          </Link>
        ))}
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
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${active ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50'}`}
                >
                  <n.icon size={18} className={active ? 'text-brand-600' : 'text-ink-400'} />
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 p-4 lg:p-8 min-w-0 animate-fade-in">{children}</main>
      </div>
    </div>
  );
}

// re-export for convenience
export { useNavigate };
