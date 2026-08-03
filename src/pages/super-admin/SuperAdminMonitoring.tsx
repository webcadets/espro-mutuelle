import { useEffect, useState } from 'react';
import { Activity, Server, Database, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { PageHeader, StatCard } from '@/components/ui/StatCard';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Feedback';
import { formatDateTime } from '@/lib/subscription';
import type { ActivityLog } from '@/lib/types';

export function SuperAdminMonitoring() {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [counts, setCounts] = useState({ mutuelles: 0, documents: 0, conversations: 0, messages: 0 });

  useEffect(() => {
    (async () => {
      const [logRes, m, d, c, msg] = await Promise.all([
        supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('mutuelles').select('id', { count: 'exact', head: true }),
        supabase.from('documents').select('id', { count: 'exact', head: true }),
        supabase.from('conversations').select('id', { count: 'exact', head: true }),
        supabase.from('messages').select('id', { count: 'exact', head: true }),
      ]);
      setLogs((logRes.data as ActivityLog[]) ?? []);
      setCounts({
        mutuelles: m.count ?? 0,
        documents: d.count ?? 0,
        conversations: c.count ?? 0,
        messages: msg.count ?? 0,
      });
      setLoading(false);
    })();
  }, []);

  if (loading) return <PageLoader label="Chargement du monitoring…" />;

  return (
    <div>
      <PageHeader title="Monitoring système" description="Journal d'audit et santé de la plateforme." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Mutuelles" value={counts.mutuelles} icon={<Server size={20} />} tone="brand" />
        <StatCard label="Documents stockés" value={counts.documents} icon={<Database size={20} />} tone="accent" />
        <StatCard label="Conversations" value={counts.conversations} icon={<Activity size={20} />} tone="brand" />
        <StatCard label="Messages IA" value={counts.messages} icon={<ShieldCheck size={20} />} tone="success" />
      </div>

      <Card>
        <CardHeader title="Journal d'audit" subtitle="50 derniers événements" />
        <CardBody className="p-0">
          {logs.length === 0 ? (
            <p className="p-6 text-sm text-ink-400 text-center">Aucun événement enregistré.</p>
          ) : (
            <div className="divide-y divide-ink-100 max-h-[60vh] overflow-y-auto">
              {logs.map((log) => (
                <div key={log.id} className="flex items-start justify-between p-4 gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-900">{log.action}</p>
                    {log.details && (
                      <p className="text-xs text-ink-400 truncate">{JSON.stringify(log.details)}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="neutral">{log.mutuelle_id ? 'tenant' : 'platform'}</Badge>
                    <span className="text-xs text-ink-400 whitespace-nowrap">{formatDateTime(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
