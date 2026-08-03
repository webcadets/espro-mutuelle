import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Users, CreditCard, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/ui/StatCard';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Feedback';
import { formatFCFA, formatDate } from '@/lib/subscription';
import type { Mutuelle, Subscription } from '@/lib/types';

interface Stats {
  mutuelleCount: number;
  memberCount: number;
  activeSubs: number;
  mrr: number;
  trialCount: number;
  graceCount: number;
  suspendedCount: number;
}

export function SuperAdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<(Mutuelle & { sub?: Subscription })[]>([]);

  useEffect(() => {
    (async () => {
      const [m, p, s] = await Promise.all([
        supabase.from('mutuelles').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, role', { count: 'exact', head: true }).eq('role', 'mutualist'),
        supabase.from('subscriptions').select('*'),
      ]);

      const mutuelles = (m.data as Mutuelle[]) ?? [];
      const subs = (s.data as Subscription[]) ?? [];
      const memberCount = p.count ?? 0;

      const activeSubs = subs.filter((x) => x.status === 'active');
      const mrr = activeSubs
        .filter((x) => x.plan === 'monthly')
        .reduce((sum, x) => sum + (x.amount ?? 0), 0)
        + activeSubs.filter((x) => x.plan === 'annual').reduce((sum, x) => sum + (x.amount ?? 0) / 12, 0);

      setStats({
        mutuelleCount: mutuelles.length,
        memberCount,
        activeSubs: activeSubs.length,
        mrr: Math.round(mrr),
        trialCount: subs.filter((x) => x.status === 'trial').length,
        graceCount: subs.filter((x) => x.status === 'grace').length,
        suspendedCount: subs.filter((x) => x.status === 'suspended' || x.status === 'expired').length,
      });

      const withSubs = mutuelles.slice(0, 6).map((mu) => ({
        ...mu,
        sub: subs.find((x) => x.mutuelle_id === mu.id),
      }));
      setRecent(withSubs);
      setLoading(false);
    })();
  }, []);

  if (loading) return <PageLoader label="Chargement du tableau de bord…" />;

  return (
    <div>
      <PageHeader
        title="Tableau de bord plateforme"
        description="Vue d'ensemble de toutes les mutuelles et abonnements."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Mutuelles" value={stats?.mutuelleCount ?? 0} icon={<Building2 size={20} />} tone="brand" />
        <StatCard label="Mutualistes" value={stats?.memberCount ?? 0} icon={<Users size={20} />} tone="accent" />
        <StatCard label="Abonnements actifs" value={stats?.activeSubs ?? 0} icon={<CreditCard size={20} />} tone="success" />
        <StatCard label="Revenu mensuel (MRR)" value={formatFCFA(stats?.mrr ?? 0)} icon={<TrendingUp size={20} />} tone="brand" hint="Estimé annualisé / 12" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Mutuelles récentes"
            subtitle="Derniers espaces créés"
            action={<Link to="/admin/mutuelles" className="text-sm font-semibold text-brand-600 hover:text-brand-700">Tout voir</Link>}
          />
          <CardBody className="p-0">
            {recent.length === 0 ? (
              <p className="p-6 text-sm text-ink-400 text-center">Aucune mutuelle pour le moment.</p>
            ) : (
              <div className="divide-y divide-ink-100">
                {recent.map((mu) => (
                  <div key={mu.id} className="flex items-center justify-between p-4 hover:bg-ink-50/50">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
                        <Building2 size={18} className="text-brand-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-900 text-sm truncate">{mu.name}</p>
                        <p className="text-xs text-ink-400">Créée le {formatDate(mu.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge tone={mu.status === 'active' ? 'success' : mu.status === 'trial' ? 'warning' : mu.status === 'suspended' ? 'danger' : 'neutral'} dot>
                        {mu.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="État des abonnements" subtitle="Répartition par statut" />
          <CardBody className="space-y-3">
            <StatusRow label="En essai" count={stats?.trialCount ?? 0} tone="warning" />
            <StatusRow label="Actifs" count={stats?.activeSubs ?? 0} tone="success" />
            <StatusRow label="En grâce" count={stats?.graceCount ?? 0} tone="warning" />
            <StatusRow label="Suspendus / expirés" count={stats?.suspendedCount ?? 0} tone="danger" />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function StatusRow({ label, count, tone }: { label: string; count: number; tone: 'warning' | 'success' | 'danger' }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-ink-50">
      <div className="flex items-center gap-2">
        {tone === 'danger' && <AlertTriangle size={16} className="text-red-500" />}
        <span className="text-sm font-medium text-ink-700">{label}</span>
      </div>
      <span className="font-display font-bold text-ink-900">{count}</span>
    </div>
  );
}
