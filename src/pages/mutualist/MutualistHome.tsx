
import { useParams, Link } from 'react-router-dom';
import { MessageSquare, FileText, History, Bot, ArrowRight, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import { MutualistNav } from './MutualistNav';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Feedback';
import { useEffect, useState } from 'react';
import type { DocumentItem } from '@/lib/types';

export function MutualistHome() {
  const { slug } = useParams();
  const { profile } = useAuth();
  const { mutuelle, subState, loading } = useMutuelleContext();

  const theme = buildMutualistTheme(
    mutuelle?.primary_color,
    mutuelle?.secondary_color
  );

  const [recentDocs, setRecentDocs] = useState<DocumentItem[]>([]);
  const [documentCount, setDocumentCount] = useState(0);
  const [convCount, setConvCount] = useState(0);

  useEffect(() => {
    if (!profile?.mutuelle_id || !profile?.id) return;

    let cancelled = false;

    (async () => {
      const [documentsResult, conversationsResult, totalDocumentsResult] =
        await Promise.all([
          supabase
            .from('documents')
            .select('*, category:document_categories!documents_category_id_fkey(*)')
            .eq('mutuelle_id', profile.mutuelle_id)
            .eq('status', 'published')
            .order('created_at', { ascending: false })
            .limit(3),

          supabase
            .from('conversations')
            .select('id', { count: 'exact', head: true })
            .eq('mutuelle_id', profile.mutuelle_id)
            .eq('user_id', profile.id),

          supabase
            .from('documents')
            .select('id', { count: 'exact', head: true })
            .eq('mutuelle_id', profile.mutuelle_id)
            .eq('status', 'published'),
        ]);

      if (cancelled) return;

      if (documentsResult.error) {
        console.error('Erreur chargement documents récents :', documentsResult.error);
      }

      if (conversationsResult.error) {
        console.error('Erreur chargement conversations :', conversationsResult.error);
      }

      if (totalDocumentsResult.error) {
        console.error('Erreur comptage documents :', totalDocumentsResult.error);
      }

      setRecentDocs((documentsResult.data as DocumentItem[]) ?? []);
      setConvCount(conversationsResult.count ?? 0);
      setDocumentCount(totalDocumentsResult.count ?? 0);
    })();

    return () => {
      cancelled = true;
    };
  }, [profile?.mutuelle_id, profile?.id]);

  if (loading) {
    return (
      <MutualistNav>
        <PageLoader label="Chargement…" />
      </MutualistNav>
    );
  }

  return (
    <MutualistNav>
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-2xl text-ink-900">
          Bonjour
          {profile?.full_name
            ? `, ${profile.full_name.split(' ')[0]}`
            : ''}
        </h1>

        <p className="mt-1 text-sm text-ink-500">
          {mutuelle?.name ?? 'Votre mutuelle'} — bienvenue dans votre espace.
        </p>
      </div>

      {/* Accès à l'assistant IA */}
      <Card className="mb-6 overflow-hidden relative">
        <div
          className="absolute inset-0"
          style={{ backgroundColor: theme.primaryStrong }}
        />

        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 right-0 h-40 w-40 bg-white rounded-full blur-3xl" />
        </div>

        <CardBody className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div style={{ color: theme.textOnPrimaryStrong }}>
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-3"
              style={{
                backgroundColor: `${theme.textOnPrimaryStrong}26`,
              }}
            >
              <Sparkles size={12} />
              Assistant IA
            </div>

            <h2 className="font-display font-extrabold text-xl">
              Posez une question à l'IA
            </h2>

            <p className="mt-1 text-sm max-w-md opacity-90">
              Obtenez une réponse instantanée à partir des documents de votre mutuelle.
            </p>
          </div>

          <Link to={`/m/${slug}/chat`}>
            <Button
              style={{
                backgroundColor: '#ffffff',
                color: theme.primaryStrong,
              }}
              rightIcon={<ArrowRight size={18} />}
            >
              Démarrer
            </Button>
          </Link>
        </CardBody>
      </Card>

      {/* Indicateurs */}
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: theme.primaryPale }}
            >
              <Bot size={18} style={{ color: theme.primary }} />
            </div>

            <div>
              <p className="text-sm text-ink-500">Statut IA</p>

              {subState ? (
                <Badge
                  tone={subState.blocked ? 'danger' : 'success'}
                  dot
                >
                  {subState.blocked ? 'Suspendu' : 'Disponible'}
                </Badge>
              ) : (
                <Badge tone="neutral">—</Badge>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: theme.secondaryPale }}
            >
              <FileText size={18} style={{ color: theme.secondary }} />
            </div>

            <div>
              <p className="text-sm text-ink-500">Documents publiés</p>
              <p className="font-display font-bold text-lg text-ink-900">
                {documentCount}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-ink-100 flex items-center justify-center">
              <History size={18} className="text-ink-600" />
            </div>

            <div>
              <p className="text-sm text-ink-500">Mes conversations</p>
              <p className="font-display font-bold text-lg text-ink-900">
                {convCount}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Documents récents et accès à l'assistant */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between p-4 border-b border-ink-100">
            <h3 className="font-semibold text-ink-900">
              Documents récents
            </h3>

            <Link
              to={`/m/${slug}/documents`}
              className="text-sm font-semibold hover:opacity-80"
              style={{ color: theme.primary }}
            >
              Voir tout
            </Link>
          </div>

          {recentDocs.length === 0 ? (
            <p className="p-6 text-sm text-ink-400 text-center">
              Aucun document publié.
            </p>
          ) : (
            <div className="divide-y divide-ink-100">
              {recentDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-3 p-3.5"
                >
                  <FileText size={18} className="text-ink-400 shrink-0" />

                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-900 truncate">
                      {doc.title}
                    </p>

                    <p className="text-xs text-ink-400">
                      {doc.category?.name ?? 'Sans catégorie'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div
            className="h-12 w-12 rounded-xl flex items-center justify-center mb-4"
            style={{ backgroundColor: theme.primaryPale }}
          >
            <MessageSquare size={22} style={{ color: theme.primary }} />
          </div>

          <h3 className="font-display font-semibold text-lg text-ink-900">
            Besoin d'une réponse rapide ?
          </h3>

          <p className="mt-1 text-sm text-ink-500">
            L'IA répond à partir des documents publiés par votre mutuelle.
          </p>

          <Link to={`/m/${slug}/chat`} className="inline-block mt-4">
            <Button
              style={{
                backgroundColor: theme.primaryStrong,
                color: theme.textOnPrimaryStrong,
              }}
              leftIcon={<MessageSquare size={16} />}
            >
              Poser une question
            </Button>
          </Link>
        </Card>
      </div>
    </MutualistNav>
  );
}
