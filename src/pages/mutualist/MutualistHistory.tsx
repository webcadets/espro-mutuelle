import { useEffect, useState } from 'react';
import { History, ChevronRight, Bot, User, MessageSquare } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import { MutualistNav } from './MutualistNav';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { formatDateTime } from '@/lib/subscription';
import type { Conversation, Message } from '@/lib/types';

export function MutualistHistory() {
  const { profile } = useAuth();
  const { mutuelle } = useMutuelleContext();
  const theme = buildMutualistTheme(mutuelle?.primary_color, mutuelle?.secondary_color);
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<{ conv: Conversation; messages: Message[] } | null>(null);

  useEffect(() => {
    if (!profile?.mutuelle_id) return;
    (async () => {
      const { data } = await supabase
        .from('conversations')
        .select('*')
        .eq('mutuelle_id', profile.mutuelle_id)
        .eq('user_id', profile.id)
        .order('updated_at', { ascending: false });
      setConversations((data as Conversation[]) ?? []);
      setLoading(false);
    })();
  }, [profile?.mutuelle_id, profile?.id]);

  const openConv = async (conv: Conversation) => {
    const { data } = await supabase.from('messages').select('*').eq('conversation_id', conv.id).order('created_at', { ascending: true });
    setSelected({ conv, messages: (data as Message[]) ?? [] });
  };

  if (loading) return <MutualistNav><PageLoader label="Chargement de votre historique…" /></MutualistNav>;

  return (
    <MutualistNav>
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-2xl text-ink-900">Mes conversations</h1>
        <p className="mt-1 text-sm text-ink-500">Retrouvez toutes vos questions à l'IA.</p>
      </div>

      <Card>
        {conversations.length === 0 ? (
          <EmptyState icon={<History size={24} />} title="Aucune conversation" description="Posez votre première question à l'IA pour démarrer." />
        ) : (
          <div className="divide-y divide-ink-100">
            {conversations.map((c) => (
              <button key={c.id} onClick={() => openConv(c)} className="w-full flex items-center justify-between p-4 hover:bg-ink-50/50 text-left gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: theme.primaryPale }}>
                    <MessageSquare size={18} style={{ color: theme.primary }} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 truncate">{c.title}</p>
                    <p className="text-xs text-ink-400">{formatDateTime(c.updated_at)}</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-ink-300 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </Card>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.conv.title} size="lg">
        {selected && (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            {selected.messages.length === 0 ? (
              <p className="text-sm text-ink-400 text-center py-6">Aucun message.</p>
            ) : (
              selected.messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-ink-100' : ''}`}
                    style={m.role === 'user' ? undefined : { backgroundColor: theme.primaryPale }}
                  >
                    {m.role === 'user' ? <User size={16} className="text-ink-600" /> : <Bot size={16} style={{ color: theme.primary }} />}
                  </div>
                  <div
                    className={`max-w-[80%] rounded-2xl p-3.5 ${m.role === 'user' ? 'bg-ink-100 text-ink-800' : 'text-ink-800'}`}
                    style={m.role === 'user' ? undefined : { backgroundColor: theme.primaryPale }}
                  >
                    <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: theme.primaryBorder }}>
                        {m.sources.map((s, i) => <Badge key={i} tone="neutral">{s.document_title}</Badge>)}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </MutualistNav>
  );
}
