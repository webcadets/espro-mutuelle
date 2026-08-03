import { useEffect, useState } from 'react';
import { MessageSquare, Search, ChevronRight, Bot, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/ui/StatCard';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { formatDateTime } from '@/lib/subscription';
import type { Conversation, Message, Profile } from '@/lib/types';

interface ConvRow extends Conversation {
  messages: Message[];
  user_profile?: Pick<Profile, 'full_name'>;
}

export function MutuelleAdminAIHistory() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<ConvRow[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ConvRow | null>(null);

  const mutuelleId = profile?.mutuelle_id;

  useEffect(() => {
    if (!mutuelleId) return;
    (async () => {
      const { data: convs } = await supabase
        .from('conversations')
        .select('*, user_profile:profiles!conversations_user_id_fkey(full_name)')
        .eq('mutuelle_id', mutuelleId)
        .order('updated_at', { ascending: false });
      const rows: ConvRow[] = [];
      for (const c of (convs ?? []) as unknown as ConvRow[]) {
        const { data: msgs } = await supabase.from('messages').select('*').eq('conversation_id', c.id).order('created_at', { ascending: true });
        rows.push({ ...c, messages: (msgs as Message[]) ?? [] });
      }
      setConversations(rows);
      setLoading(false);
    })();
  }, [mutuelleId]);

  const filtered = conversations.filter((c) => {
    const q = query.toLowerCase();
    return c.title.toLowerCase().includes(q) || (c.user_profile?.full_name ?? '').toLowerCase().includes(q);
  });

  if (loading) return <PageLoader label="Chargement de l'historique IA…" />;

  return (
    <div>
      <PageHeader title="Historique IA" description="Toutes les conversations entre vos mutualistes et l'IA." />

      <Card className="mb-4 p-4">
        <Input leftIcon={<Search size={18} />} placeholder="Rechercher une conversation…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState icon={<MessageSquare size={24} />} title="Aucune conversation" description="Les questions de vos mutualistes apparaîtront ici." />
        ) : (
          <div className="divide-y divide-ink-100">
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className="w-full flex items-center justify-between p-4 hover:bg-ink-50/50 text-left gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
                    <MessageSquare size={18} className="text-brand-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{c.title}</p>
                    <p className="text-xs text-ink-400 truncate">
                      {c.user_profile?.full_name ?? 'Mutualiste'} · {c.messages.length} message(s) · {formatDateTime(c.updated_at)}
                    </p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-ink-300 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title}
        description={selected?.user_profile?.full_name ? `Par ${selected.user_profile.full_name}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {selected.messages.length === 0 ? (
              <p className="text-sm text-ink-400 text-center py-6">Aucun message.</p>
            ) : (
              selected.messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-ink-100' : 'bg-brand-100'}`}>
                    {m.role === 'user' ? <User size={16} className="text-ink-600" /> : <Bot size={16} className="text-brand-700" />}
                  </div>
                  <div className={`max-w-[80%] rounded-2xl p-3.5 ${m.role === 'user' ? 'bg-ink-100 text-ink-800' : 'bg-brand-50 text-ink-800'}`}>
                    <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-brand-200/50 flex flex-wrap gap-1.5">
                        {m.sources.map((s, i) => <Badge key={i} tone="brand">{s.document_title}</Badge>)}
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] text-ink-400">{formatDateTime(m.created_at)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
