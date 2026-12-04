
import { useEffect, useState } from 'react';
import { FileText, Search, FolderTree, MessageCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useMutuelleContext } from '@/lib/useMutuelleContext';
import { buildMutualistTheme } from '@/lib/branding/mutualistTheme';
import { MutualistNav } from './MutualistNav';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState, PageLoader } from '@/components/ui/Feedback';
import { formatDate } from '@/lib/subscription';
import type { DocumentItem, Category } from '@/lib/types';

export function MutualistDocuments() {
  const { profile } = useAuth();
  const { mutuelle } = useMutuelleContext();
  const theme = buildMutualistTheme(
    mutuelle?.primary_color,
    mutuelle?.secondary_color
  );

  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => {
    if (!profile?.mutuelle_id) return;

    (async () => {
      setLoading(true);

      const [d, c] = await Promise.all([
        supabase
          .from('documents')
          .select('*, category:document_categories!documents_category_id_fkey(*)')
          .eq('mutuelle_id', profile.mutuelle_id)
          .eq('status', 'published')
          .order('created_at', { ascending: false }),

        supabase
          .from('document_categories')
          .select('*')
          .eq('mutuelle_id', profile.mutuelle_id)
          .order('name'),
      ]);

      setDocuments((d.data as DocumentItem[]) ?? []);
      setCategories((c.data as Category[]) ?? []);
      setLoading(false);
    })();
  }, [profile?.mutuelle_id]);

  const filtered = documents.filter((d) => {
    const matchesQuery = d.title
      .toLowerCase()
      .includes(query.toLowerCase());

    const matchesCat =
      catFilter === 'all' || d.category_id === catFilter;

    return matchesQuery && matchesCat;
  });

  if (loading) {
    return (
      <MutualistNav>
        <PageLoader label="Chargement des documents…" />
      </MutualistNav>
    );
  }

  return (
    <MutualistNav>
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-2xl text-ink-900">
          Documents
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Consultez les documents publiés par votre mutuelle.
          Pour obtenir des informations sur leur contenu,
          posez vos questions à l'assistant IA.
        </p>
      </div>

      <Card className="mb-4 p-4 grid sm:grid-cols-2 gap-3">
        <Input
          leftIcon={<Search size={18} />}
          placeholder="Rechercher…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setCatFilter('all')}
            className="px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition"
            style={
              catFilter === 'all'
                ? {
                    backgroundColor: theme.primaryPale,
                    color: theme.primary,
                  }
                : undefined
            }
          >
            <FolderTree size={14} className="inline mr-1" />
            Toutes
          </button>

          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCatFilter(c.id)}
              className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                catFilter === c.id
                  ? ''
                  : 'text-ink-600 hover:bg-ink-50'
              }`}
              style={
                catFilter === c.id
                  ? {
                      backgroundColor: theme.primaryPale,
                      color: theme.primary,
                    }
                  : undefined
              }
            >
              {c.name}
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FileText size={24} />}
            title="Aucun document"
            description="Votre mutuelle n'a pas encore publié de document."
          />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => (
            <Card key={doc.id} hover className="p-5 flex flex-col">
              <div className="flex items-start gap-3">
                <div
                  className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: theme.primaryPale }}
                >
                  <FileText
                    size={20}
                    style={{ color: theme.primary }}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-900 truncate">
                    {doc.title}
                  </p>
                  <p className="text-xs text-ink-400 mt-0.5">
                    {doc.category?.name ?? 'Sans catégorie'} ·{' '}
                    {formatDate(doc.created_at)}
                  </p>
                </div>
              </div>

              {doc.tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {doc.tags.slice(0, 3).map((t) => (
                    <Badge key={t} tone="neutral">
                      {t}
                    </Badge>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Card className="mt-6 p-5">
        <div className="flex items-start gap-3">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: theme.primaryPale }}
          >
            <MessageCircle
              size={21}
              style={{ color: theme.primary }}
            />
          </div>

          <div className="flex-1">
            <h2 className="font-semibold text-ink-900">
              Besoin d'une information ?
            </h2>
            <p className="text-sm text-ink-500 mt-1">
              Interrogez l'assistant IA sur le règlement intérieur,
              les statuts, les procédures et les autres documents
              publiés par votre mutuelle.
            </p>

            <a
              href="../chat"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition"
              style={{
                backgroundColor: theme.primary,
                color: '#ffffff',
              }}
            >
              <MessageCircle size={16} />
              Poser une question à l'IA
            </a>
          </div>
        </div>
      </Card>
    </MutualistNav>
  );
}
