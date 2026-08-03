import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Users, MessageSquare, CreditCard, Upload, Plus, ExternalLink, Clock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { PageHeader, StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Feedback';
import { formatDate, formatFCFA } from '@/lib/subscription';
import type { ActivityLog } from '@/lib/types';

export function MutuelleAdminDashboard() {
  const { profile } = useAuth();
  const { mutuelle, subState, subscription } = useMutuelleContext();
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ documents: 0, members: 0, conversations: 0 });
  const [recentActivity, setRecentActivity] = useState<ActivityLog[]>([]);

  useEffect(() => {
    if (!mutuelle) { setLoading(false); return; }
    (async () => {
      const [d, m, c, a] = await Promise.all([
        supabase.from('documents').select('id', { count: 'exact', head: true }).eq('mutuelle_id', mutuelle.id),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('mutuelle_id', mutuelle.id).eq('role', 'mutualist'),
        supabase.from('conversations').select('id', { count: 'exact', head: true }).eq('mutuelle_id', mutuelle.id),
        supabase.from('activity_log').select('*').eq('mutuelle_id', mutuelle.id).order('created_at', { ascending: false }).limit(8),
      ]);
      setCounts({ documents: d.count ?? 0, members: m.count ?? 0, conversations: c.count ?? 0 });
      setRecentActivity((a.data as ActivityLog[]) ?? []);
      setLoading(false);
    })();
  }, [mutuelle]);

  if (loading) return <PageLoader label="Chargement de votre espace…" />;
  if (!mutuelle) return <PageLoader label="Configuration de votre mutuelle…" />;

  const link = `${window.location.origin}/#/m/${mutuelle.custom_link_slug}`;

  return (
    <div>
      <PageHeader
        title={mutuelle.name}
        description="Tableau de bord de votre mutuelle."
        action={
          <Button variant="outline" leftIcon={<ExternalLink size={16} />} onClick={() => navigator.clipboard.writeText(link)}>
            Copier le lien mutualistes
          </Button>
        }
      />

      {/* Subscription banner */}
      {subState && (
        <Card className={`mb-6 p-5 ${subState.tone === 'danger' ? 'border-red-200 bg-red-50/50' : subState.tone === 'warning' ? 'border-amber-200 bg-amber-50/50' : 'border-emerald-200 bg-emerald-50/40'}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${subState.tone === 'danger' ? 'bg-red-100 text-red-600' : subState.tone === 'warning' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                <CreditCard size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-ink-900">Abonnement {subscription?.plan === 'annual' ? 'annuel' : 'mensuel'}</p>
                  <Badge tone={subState.tone === 'success' ? 'success' : subState.tone === 'warning' ? 'warning' : subState.tone === 'danger' ? 'danger' : 'neutral'} dot>
                    {subState.label}
                  </Badge>
                </div>
                <p className="text-sm text-ink-500 mt-0.5">
                  {subState.blocked
                    ? 'Accès suspendu — un paiement réactivera immédiatement l’accès.'
                    : subState.inTrial
                      ? `Essai — ${subState.daysLeft} jour(s) restant(s) avant la fin de l'essai.`
                      : subState.inGrace
                        ? `Période de grâce — ${subState.daysLeft} jour(s) restant(s) avant suspension.`
                        : subState.daysLeft != null
                          ? `${subState.daysLeft} jour(s) restant(s) dans la période en cours.`
                          : 'Période en cours.'}
                </p>
              </div>
            </div>
            <Link to="/app/subscription">
              <Button variant="subtle" leftIcon={<CreditCard size={16} />}>Gérer l'abonnement</Button>
            </Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Documents" value={counts.documents} icon={<FileText size={20} />} tone="brand" />
        <StatCard label="Mutualistes" value={counts.members} icon={<Users size={20} />} tone="accent" />
        <StatCard label="Conversations IA" value={counts.conversations} icon={<MessageSquare size={20} />} tone="brand" />
        <StatCard label="Montant" value={formatFCFA(subscription?.amount)} icon={<CreditCard size={20} />} tone="success" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Lien personnalisé" subtitle="À partager avec vos mutualistes" />
          <CardBody>
            <div className="bg-ink-50 rounded-xl p-3 font-mono text-sm text-ink-700 break-all">
              {link}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" leftIcon={<ExternalLink size={14} />} onClick={() => navigator.clipboard.writeText(link)}>
                Copier le lien
              </Button>
              <Link to="/app/documents">
                <Button size="sm" variant="ghost" leftIcon={<Upload size={14} />}>Ajouter un document</Button>
              </Link>
              <Link to="/app/members">
                <Button size="sm" variant="ghost" leftIcon={<Plus size={14} />}>Inviter un membre</Button>
              </Link>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Activité récente" subtitle="Actions dans votre mutuelle" />
          <CardBody className="p-0">
            {recentActivity.length === 0 ? (
              <p className="p-6 text-sm text-ink-400 text-center">Aucune activité récente.</p>
            ) : (
              <div className="divide-y divide-ink-100">
                {recentActivity.map((log) => (
                  <div key={log.id} className="flex items-center justify-between p-3.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Clock size={14} className="text-ink-300 shrink-0" />
                      <span className="text-sm text-ink-700 truncate">{log.action}</span>
                    </div>
                    <span className="text-xs text-ink-400 shrink-0">{formatDate(log.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
