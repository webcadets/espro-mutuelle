import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/lib/auth';
import { authCallbackType, clearAuthCallbackHash } from '@/lib/supabase';
import { ToastProvider } from '@/components/ui/Toast';
import { PageLoader } from '@/components/ui/Feedback';
import { AppShell } from '@/components/AppShell';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ActivateAccountPage } from '@/pages/ActivateAccountPage';
import { SetupPage } from '@/pages/SetupPage';
import { DashboardRouter } from '@/pages/DashboardRouter';

import { SuperAdminDashboard } from '@/pages/super-admin/SuperAdminDashboard';
import { SuperAdminMutuelles } from '@/pages/super-admin/SuperAdminMutuelles';
import { SuperAdminSubscriptions } from '@/pages/super-admin/SuperAdminSubscriptions';
import { SuperAdminMonitoring } from '@/pages/super-admin/SuperAdminMonitoring';

import { MutuelleAdminDashboard } from '@/pages/mutuelle-admin/MutuelleAdminDashboard';
import { MutuelleAdminDocuments } from '@/pages/mutuelle-admin/MutuelleAdminDocuments';
import { MutuelleAdminMembers } from '@/pages/mutuelle-admin/MutuelleAdminMembers';
import { MutuelleAdminAIHistory } from '@/pages/mutuelle-admin/MutuelleAdminAIHistory';
import { MutuelleAdminSubscription } from '@/pages/mutuelle-admin/MutuelleAdminSubscription';
import { MutuelleAdminSettings } from '@/pages/mutuelle-admin/MutuelleAdminSettings';

import { MutualistEntry } from '@/pages/mutualist/MutualistEntry';
import { MutualistHome } from '@/pages/mutualist/MutualistHome';
import { MutualistChat } from '@/pages/mutualist/MutualistChat';
import { MutualistDocuments } from '@/pages/mutualist/MutualistDocuments';
import { MutualistHistory } from '@/pages/mutualist/MutualistHistory';
import { MutualistResetPassword } from '@/pages/mutualist/MutualistResetPassword';
import { supabase } from '@/lib/supabase';
import type { Mutuelle } from '@/lib/types';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Initialisation…" />;
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <PageLoader label="Vérification des accès…" />;
  if (!profile || !roles.includes(profile.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function RootRoute() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (authCallbackType === 'invite' && !loading) {
      clearAuthCallbackHash();
    }
  }, [loading]);

  if (authCallbackType === 'invite') {
    if (loading) return <PageLoader label="Activation de votre compte…" />;
    if (user) return <Navigate to="/activate-account" replace />;
  }

  return <LandingPage />;
}

function AdminRoutes() {
  return (
    <RequireAuth>
      <RequireRole roles={['super_admin']}>
        <AppShell>
          <Routes>
            <Route index element={<SuperAdminDashboard />} />
            <Route path="mutuelles" element={<SuperAdminMutuelles />} />
            <Route path="subscriptions" element={<SuperAdminSubscriptions />} />
            <Route path="monitoring" element={<SuperAdminMonitoring />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </AppShell>
      </RequireRole>
    </RequireAuth>
  );
}

function AppRoutes() {
  return (
    <RequireAuth>
      <RequireRole roles={['mutuelle_admin', 'support_agent']}>
        <AppShell>
          <Routes>
            <Route index element={<MutuelleAdminDashboard />} />
            <Route path="documents" element={<MutuelleAdminDocuments />} />
            <Route path="members" element={<MutuelleAdminMembers />} />
            <Route path="ai-history" element={<MutuelleAdminAIHistory />} />
            <Route path="subscription" element={<MutuelleAdminSubscription />} />
            <Route path="settings" element={<MutuelleAdminSettings />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </AppShell>
      </RequireRole>
    </RequireAuth>
  );
}
function MutualistChatRoute() {
  return <MutualistAccess><MutualistChat /></MutualistAccess>;
}

function MutualistAccess({ children }: { children: React.ReactNode }) {
  const { slug } = useParams();
  const { profile, loading } = useAuth();
  const [mutuelle, setMutuelle] = useState<Mutuelle | null>(null);
  const [resolving, setResolving] = useState(true);

  useEffect(() => {
    let active = true;
    if (!slug) return;
    supabase.from('mutuelles').select('*').eq('custom_link_slug', slug).maybeSingle().then(({ data }) => {
      if (active) {
        setMutuelle((data as Mutuelle) ?? null);
        setResolving(false);
      }
    });
    return () => { active = false; };
  }, [slug]);

  if (loading || resolving) return <PageLoader label="Vérification des accès…" />;
  if (!mutuelle) return <Navigate to="/login" replace />;
  if (!profile || profile.role !== 'mutualist' || profile.mutuelle_id !== mutuelle.id || !profile.is_active) {
    return <Navigate to={`/m/${slug}`} replace />;
  }
  return <>{children}</>;
}

function MutualistNavRoutes() {
  return (
    <MutualistAccess>
      <Routes>
        <Route path="home" element={<MutualistHome />} />
        <Route path="documents" element={<MutualistDocuments />} />
        <Route path="history" element={<MutualistHistory />} />
      </Routes>
    </MutualistAccess>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRoute />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/activate-account" element={<RequireAuth><ActivateAccountPage /></RequireAuth>} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/dashboard" element={<RequireAuth><DashboardRouter /></RequireAuth>} />

            <Route path="/admin/*" element={<AdminRoutes />} />
            <Route path="/app/*" element={<AppRoutes />} />

            {/* Mutualiste — entry page is public, inner pages require auth */}
            <Route path="/m/:slug" element={<MutualistEntry />} />
            <Route path="/m/:slug/reset-password" element={<MutualistResetPassword />} />
            <Route path="/m/:slug/chat" element={<MutualistChatRoute />} />
            <Route path="/m/:slug/*" element={<MutualistNavRoutes />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
