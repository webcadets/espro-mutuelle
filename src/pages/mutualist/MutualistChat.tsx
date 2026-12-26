import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Send, Bot, User, FileText, Plus, MessageSquare, AlertCircle, Sparkles, LogOut } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { MutualistBrandMark } from '@/components/mutualist/MutualistBrandMark';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageLoader, Spinner } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import type { Conversation, Message, MessageSource } from '@/lib/types';

const SUGGESTIONS = [
  'Quels sont les délais de remboursement ?',
  'Comment adhérer à la mutuelle ?',
  'Quelles prestations sont couvertes ?',
];

export function MutualistChat() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const { mutuelle, subState, logoUrl } = useMutuelleContext();
  const theme = buildMutualistTheme(mutuelle?.primary_color, mutuelle?.secondary_color);
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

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

  const loadConversations = useCallback(async () => {
    if (!profile?.mutuelle_id) return;
    const { data } = await supabase
      .from('conversations')
      .select('*')
      .eq('mutuelle_id', profile.mutuelle_id)
      .eq('user_id', profile.id)
      .order('updated_at', { ascending: false });
    const convs = (data as Conversation[]) ?? [];
    setConversations(convs);
    if (convs.length > 0 && !active) setActive(convs[0]);
    setLoading(false);
  }, [profile?.mutuelle_id, profile?.id, active]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (subState?.blocked) setBlocked(true);
    else setBlocked(false);
  }, [subState]);

  useEffect(() => {
    if (!active) { setMessages([]); return; }
    supabase.from('messages').select('*').eq('conversation_id', active.id).order('created_at', { ascending: true }).then(({ data }) => setMessages((data as Message[]) ?? []));
  }, [active]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const newConversation = async () => {
    if (!profile?.mutuelle_id) return;
    const { data, error } = await supabase.from('conversations').insert({
      mutuelle_id: profile.mutuelle_id,
      user_id: profile.id,
      title: 'Nouvelle conversation',
    }).select().single();
    if (error) { toast.push({ tone: 'error', title: 'Erreur', message: error.message }); return; }
    setActive(data as Conversation);
    setConversations((prev) => [data as Conversation, ...prev]);
    setMessages([]);
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || content.length > 2000 || sending || blocked || !profile?.mutuelle_id) return;

    let conv = active;
    if (!conv) {
      const { data, error } = await supabase.from('conversations').insert({
        mutuelle_id: profile.mutuelle_id,
        user_id: profile.id,
        title: content.slice(0, 40),
      }).select().single();
      if (error) { toast.push({ tone: 'error', title: 'Erreur', message: error.message }); return; }
      conv = data as Conversation;
      setActive(conv);
      setConversations((prev) => [conv as Conversation, ...prev]);
    }

    // Optimistic user message
    const optimistic: Message = {
      id: 'temp-' + Date.now(),
      conversation_id: conv.id,
      mutuelle_id: profile.mutuelle_id,
      role: 'user',
      content,
      sources: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    setSending(true);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) throw new Error('Session expirée. Reconnectez-vous.');
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ question: content, mutuelle_id: profile.mutuelle_id, conversation_id: conv.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.push({ tone: 'error', title: 'Erreur IA', message: data?.error || `Erreur ${res.status}` });
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setSending(false);
        return;
      }
      // Persist the user message + assistant reply
      const { data: userMsg } = await supabase.from('messages').insert({
        conversation_id: conv.id,
        mutuelle_id: profile.mutuelle_id,
        role: 'user',
        content,
      }).select().single();
      const { data: aiMsg } = await supabase.from('messages').insert({
        conversation_id: conv.id,
        mutuelle_id: profile.mutuelle_id,
        role: 'assistant',
        content: data.answer,
        sources: data.sources ?? null,
      }).select().single();

      // Replace optimistic + append assistant
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimistic.id),
        (userMsg as Message),
        (aiMsg as Message),
      ].filter(Boolean) as Message[]);

      // Update conversation title if first message
      if (conv.title === 'Nouvelle conversation') {
        await supabase.from('conversations').update({ title: content.slice(0, 40) }).eq('id', conv.id);
        setConversations((prev) => prev.map((c) => c.id === conv!.id ? { ...c, title: content.slice(0, 40) } : c));
      }
    } catch (e) {
      toast.push({ tone: 'error', title: 'Erreur réseau', message: (e as Error).message });
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
    }
    setSending(false);
  };

  if (authLoading || loading) return <PageLoader label="Chargement de l'assistant…" />;

  if (!user) {
    navigate(`/login?redirect=${encodeURIComponent(`/m/${slug}/chat`)}`);
    return null;
  }

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <header className="h-16 glass border-b border-ink-200/70 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <MutualistBrandMark mutuelle={mutuelle} logoUrl={logoUrl} homeHref={`/m/${slug}/home`} />
        </div>
        <div className="flex items-center gap-2">
          {subState && <Badge tone={subState.tone === 'success' ? 'success' : subState.tone === 'warning' ? 'warning' : 'danger'} dot>{subState.label}</Badge>}
          <Button size="sm" variant="ghost" onClick={() => navigate(`/m/${slug}`)}>Accueil</Button>
        </div>
      </header>

      <div className="flex-1 flex max-w-7xl mx-auto w-full">
        {/* Sidebar conversations */}
        <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-ink-200/70 bg-white">
          <div className="p-3 border-b border-ink-100">
            <Button size="sm" variant="outline" className="w-full" leftIcon={<Plus size={16} />} onClick={newConversation}>Nouvelle conversation</Button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {conversations.length === 0 ? (
              <p className="text-xs text-ink-400 text-center py-6">Aucune conversation.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActive(c)}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-left transition ${active?.id === c.id ? '' : 'text-ink-600 hover:bg-ink-50'}`}
                  style={active?.id === c.id ? { backgroundColor: theme.primaryPale, color: theme.primary } : undefined}
                >
                  <MessageSquare size={15} className="shrink-0 text-ink-400" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))
            )}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="m-3 mt-auto flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-900 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <LogOut size={18} className="text-ink-400" />
            {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </aside>

        {/* Chat */}
        <div className="flex-1 flex flex-col min-w-0">
          {blocked ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md text-center">
                <div className="h-14 w-14 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
                  <AlertCircle size={26} className="text-red-600" />
                </div>
                <h2 className="font-display font-bold text-xl text-ink-900">Accès suspendu</h2>
                <p className="mt-2 text-sm text-ink-500">
                  L'abonnement de votre mutuelle a expiré. L'IA sera de nouveau accessible dès la réactivation du paiement.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 lg:px-8 py-6">
                {messages.length === 0 ? (
                  <div className="max-w-2xl mx-auto text-center py-12">
                    <div className="h-16 w-16 rounded-2xl flex items-center justify-center mx-auto mb-5" style={{ backgroundColor: theme.primaryStrong }}>
                      <Bot size={30} style={{ color: theme.textOnPrimaryStrong }} />
                    </div>
                    <h1 className="font-display font-extrabold text-2xl text-ink-900">Posez votre question</h1>
                    <p className="mt-2 text-ink-500">L'IA répond à partir des documents de {mutuelle?.name ?? 'votre mutuelle'}.</p>
                    <div className="mt-8 grid sm:grid-cols-3 gap-3">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          onClick={() => send(s)}
                          className="text-left p-4 rounded-xl bg-white border border-ink-200 hover:shadow-card transition text-sm text-ink-700"
                        >
                          <Sparkles size={16} style={{ color: theme.primary }} className="mb-2" />
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto space-y-5">
                    {messages.map((m) => (
                      <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                        <div
                          className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-ink-100 text-ink-600' : ''}`}
                          style={m.role === 'user' ? undefined : { backgroundColor: theme.primaryStrong, color: theme.textOnPrimaryStrong }}
                        >
                          {m.role === 'user' ? <User size={16} /> : <Bot size={16} />}
                        </div>
                        <div className={`max-w-[80%] rounded-2xl p-4 ${m.role === 'user' ? 'bg-ink-900 text-white' : 'bg-white border border-ink-200 text-ink-800'}`}>
                          <p className="text-sm whitespace-pre-wrap leading-relaxed">{m.content}</p>
                          {m.sources && m.sources.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-ink-100">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400 mb-1.5">Sources</p>
                              <div className="flex flex-wrap gap-1.5">
                                {m.sources.map((s: MessageSource, i: number) => (
                                  <details key={i} className="w-full px-2 py-1 rounded-lg text-xs" style={{ backgroundColor: theme.primaryPale, color: theme.primary }}>
                                    <summary className="cursor-pointer font-medium"><FileText size={12} className="inline" /> [{s.source_number ?? i + 1}] {s.document_title}{typeof s.chunk_index === 'number' ? ` · Fragment ${s.chunk_index + 1}` : ''}</summary>
                                    <p className="mt-2 whitespace-pre-wrap text-ink-700">{s.excerpt}</p>
                                  </details>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {sending && (
                      <div className="flex gap-3">
                        <div className="h-9 w-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: theme.primaryStrong, color: theme.textOnPrimaryStrong }}>
                          <Bot size={16} />
                        </div>
                        <div className="bg-white border border-ink-200 rounded-2xl p-4 flex items-center gap-2 text-ink-400">
                          <span style={{ color: theme.primary }}><Spinner size={16} /></span>
                          <span className="text-sm">L'IA analyse les documents…</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="border-t border-ink-200/70 bg-white p-4">
                <form
                  onSubmit={(e) => { e.preventDefault(); send(input); }}
                  className="max-w-3xl mx-auto flex items-end gap-2"
                >
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
                    placeholder="Écrivez votre question…"
                    maxLength={2000}
                    rows={1}
                    className="flex-1 resize-none px-4 py-3 rounded-xl border border-ink-200 bg-white text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 max-h-32"
                    style={{ '--tw-ring-color': `${theme.primary}4D` } as React.CSSProperties}
                  />
                  <Button type="submit" size="lg" loading={sending} disabled={!input.trim()} aria-label="Envoyer" style={{ backgroundColor: theme.primaryStrong, color: theme.textOnPrimaryStrong }}>
                    <Send size={18} />
                  </Button>
                </form>
                <p className="text-center text-xs text-ink-400 mt-2">L'IA répond à partir des documents de votre mutuelle.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
