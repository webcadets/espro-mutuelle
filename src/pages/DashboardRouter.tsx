import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { PageLoader } from '@/components/ui/Feedback';

/** Redirects to the correct home based on role. */
export function DashboardRouter() {
  const { profile, loading } = useAuth();
  if (loading) return <PageLoader label="Chargement de votre espace…" />;
  if (!profile) return <Navigate to="/login" replace />;
  switch (profile.role) {
    case 'super_admin':
      return <Navigate to="/admin" replace />;
    case 'mutualist':
    case 'reader':
      return <Navigate to="/m" replace />;
    case 'mutuelle_admin':
    case 'support_agent':
      return <Navigate to="/app" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
}
