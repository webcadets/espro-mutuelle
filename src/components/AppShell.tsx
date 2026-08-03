import { type ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Activity,
  FolderOpen,
  Users,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { roleLabel } from '@/lib/types';
import { Logo } from '@/components/ui/Logo';
import { Badge } from '@/components/ui/Badge';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  super_admin: [
    { to: '/admin', label: 'Tableau de bord', icon: LayoutDashboard },
    { to: '/admin/mutuelles', label: 'Mutuelles', icon: Building2 },
    { to: '/admin/subscriptions', label: 'Abonnements', icon: CreditCard },
    { to: '/admin/monitoring', label: 'Monitoring', icon: Activity },
  ],
  mutuelle_admin: [
    { to: '/app', label: 'Tableau de bord', icon: LayoutDashboard },
    { to: '/app/documents', label: 'Documents', icon: FolderOpen },
    { to: '/app/members', label: 'Membres', icon: Users },
    { to: '/app/ai-history', label: 'Historique IA', icon: MessageSquare },
    { to: '/app/subscription', label: 'Abonnement', icon: CreditCard },
    { to: '/app/settings', label: 'Paramètres', icon: Settings },
  ],
  support_agent: [
    { to: '/app', label: 'Tableau de bord', icon: LayoutDashboard },
    { to: '/app/documents', label: 'Documents', icon: FolderOpen },
    { to: '/app/members', label: 'Membres', icon: Users },
    { to: '/app/ai-history', label: 'Historique IA', icon: MessageSquare },
  ],
  mutualist: [
    { to: '/m', label: 'Accueil', icon: LayoutDashboard },
    { to: '/m/chat', label: 'Question à l’IA', icon: MessageSquare },
    { to: '/m/documents', label: 'Documents', icon: FolderOpen },
    { to: '/m/history', label: 'Mes conversations', icon: MessageSquare },
  ],
  reader: [
    { to: '/m', label: 'Documents', icon: FolderOpen },
  ],
};

const ROLE_AREA: Record<string, string> = {
  super_admin: 'Console plateforme',
  mutuelle_admin: 'Espace mutuelle',
  support_agent: 'Espace support',
  mutualist: 'Espace mutualiste',
  reader: 'Espace lecture',
};

export function AppShell({ children }: { children?: ReactNode }) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  if (!profile) return null;

  const nav = NAV_BY_ROLE[profile.role] ?? [];
  const area = ROLE_AREA[profile.role] ?? 'Espace';

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const initials = (profile.full_name || profile.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-ink-50 flex">
      {/* Sidebar — desktop */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-ink-200/70 fixed inset-y-0 left-0 z-30">
        <div className="h-16 flex items-center px-5 border-b border-ink-100">
          <Link to="/">
            <Logo size="sm" />
          </Link>
        </div>
        <div className="px-3 py-4 flex-1 overflow-y-auto">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-400 mb-2">{area}</p>
          <nav className="space-y-0.5">
            {nav.map((item) => {
              const active = location.pathname === item.to || (item.to !== '/admin' && item.to !== '/app' && item.to !== '/m' && location.pathname.startsWith(item.to));
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
                  }`}
                >
                  <Icon size={18} className={active ? 'text-brand-600' : 'text-ink-400'} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="p-3 border-t border-ink-100">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-900 transition"
          >
            <LogOut size={18} className="text-ink-400" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white flex flex-col animate-slide-in">
            <div className="h-16 flex items-center justify-between px-5 border-b border-ink-100">
              <Logo size="sm" />
              <button onClick={() => setMobileOpen(false)} className="text-ink-400 hover:text-ink-700">
                <X size={20} />
              </button>
            </div>
            <div className="px-3 py-4 flex-1 overflow-y-auto">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-400 mb-2">{area}</p>
              <nav className="space-y-0.5">
                {nav.map((item) => {
                  const active = location.pathname === item.to || (item.to !== '/admin' && item.to !== '/app' && item.to !== '/m' && location.pathname.startsWith(item.to));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        active ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50'
                      }`}
                    >
                      <Icon size={18} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="p-3 border-t border-ink-100">
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-600 hover:bg-ink-50"
              >
                <LogOut size={18} />
                Déconnexion
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 lg:pl-64 min-w-0">
        {/* Topbar */}
        <header className="h-16 sticky top-0 z-20 glass border-b border-ink-200/70 flex items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-600 hover:bg-ink-100"
            >
              <Menu size={20} />
            </button>
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-ink-900">{area}</p>
              <p className="text-xs text-ink-400">{profile.full_name || 'Utilisateur'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="relative h-10 w-10 inline-flex items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100">
              <Bell size={18} />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent-500" />
            </button>

            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 h-10 pl-1.5 pr-2 rounded-lg hover:bg-ink-100 transition"
              >
                <div className="h-7 w-7 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white text-xs font-bold flex items-center justify-center">
                  {initials}
                </div>
                <ChevronDown size={16} className="text-ink-400 hidden sm:block" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-card-lg border border-ink-200 z-20 animate-fade-in overflow-hidden">
                    <div className="p-4 border-b border-ink-100">
                      <p className="text-sm font-semibold text-ink-900 truncate">{profile.full_name || 'Utilisateur'}</p>
                      <p className="text-xs text-ink-500 truncate">{profile.email}</p>
                      <div className="mt-2">
                        <Badge tone="brand">{roleLabel(profile.role)}</Badge>
                      </div>
                    </div>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-4 py-3 text-sm text-ink-700 hover:bg-ink-50 transition"
                    >
                      <LogOut size={16} className="text-ink-400" />
                      Se déconnecter
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-8 max-w-7xl mx-auto animate-fade-in">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
