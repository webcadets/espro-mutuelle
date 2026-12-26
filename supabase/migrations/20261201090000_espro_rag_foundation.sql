
-- ============================================================
-- ESPRO RAG - PHASE 1
-- Fondation de l'indexation documentaire et recherche vectorielle
-- Extension : pgvector
-- Embeddings : Cloudflare Workers AI BGE-M3 (1024 dimensions)
--
-- VERSION CORRIGEE POUR VALIDATION
-- NE PAS APPLIQUER AVANT VALIDATION FINALE
-- ============================================================


-- 1. EXTENSION VECTORIELLE
-- ============================================================

create extension if not exists vector with schema extensions;


-- 2. COLONNES D'INDEXATION DES DOCUMENTS
-- ============================================================

alter table public.documents
  add column if not exists ingestion_status text not null default 'pending',
  add column if not exists ingestion_error text,
  add column if not exists indexed_at timestamptz,
  add column if not exists content_checksum text;

alter table public.documents
  drop constraint if exists documents_ingestion_status_check;

alter table public.documents
  add constraint documents_ingestion_status_check
  check (
    ingestion_status in (
      'pending',
      'processing',
      'completed',
      'failed',
      'skipped'
    )
  );


-- 3. CLE UNIQUE DOCUMENT + MUTUELLE
-- ============================================================
-- Permet aux tables RAG de garantir que le document
-- appartient rÃ©ellement Ã  la mutuelle indiquÃ©e.

create unique index if not exists
  documents_id_mutuelle_id_unique_idx
on public.documents(id, mutuelle_id);


-- 4. FILE D'ATTENTE D'INDEXATION
-- ============================================================

create table if not exists public.document_ingestion_jobs (
  id uuid primary key default gen_random_uuid(),

  document_id uuid not null,
  mutuelle_id uuid not null
    references public.mutuelles(id)
    on delete cascade,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'processing',
        'completed',
        'failed'
      )
    ),

  attempts integer not null default 0
    check (attempts >= 0),

  last_error text,
  locked_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint document_ingestion_jobs_document_mutuelle_fkey
    foreign key (document_id, mutuelle_id)
    references public.documents(id, mutuelle_id)
    on delete cascade
);


-- 5. INDEX DE LA FILE D'ATTENTE
-- ============================================================

create index if not exists
  document_ingestion_jobs_status_created_idx
on public.document_ingestion_jobs(status, created_at);

create index if not exists
  document_ingestion_jobs_mutuelle_idx
on public.document_ingestion_jobs(mutuelle_id, created_at desc);

create unique index if not exists
  document_ingestion_jobs_one_open_job_idx
on public.document_ingestion_jobs(document_id)
where status in ('pending', 'processing');


-- 6. TABLE DES FRAGMENTS DOCUMENTAIRES
-- ============================================================

create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),

  document_id uuid not null,
  mutuelle_id uuid not null
    references public.mutuelles(id)
    on delete cascade,

  chunk_index integer not null
    check (chunk_index >= 0),

  content text not null,

  embedding extensions.vector(1024),

  metadata jsonb not null default '{}'::jsonb,

  content_checksum text,

  created_at timestamptz not null default now(),

  unique (document_id, chunk_index),

  constraint document_chunks_document_mutuelle_fkey
    foreign key (document_id, mutuelle_id)
    references public.documents(id, mutuelle_id)
    on delete cascade
);


-- 7. INDEX DES FRAGMENTS
-- ============================================================

create index if not exists
  document_chunks_mutuelle_document_idx
on public.document_chunks(mutuelle_id, document_id);

create index if not exists
  document_chunks_metadata_idx
on public.document_chunks
using gin(metadata);

create index if not exists
  document_chunks_embedding_hnsw_idx
on public.document_chunks
using hnsw (
  embedding extensions.vector_cosine_ops
)
where embedding is not null;


-- 8. SECURITE DES TABLES
-- ============================================================

alter table public.document_chunks
  enable row level security;

alter table public.document_ingestion_jobs
  enable row level security;

revoke all on table public.document_chunks
from anon, authenticated;

revoke all on table public.document_ingestion_jobs
from anon, authenticated;

grant all on table public.document_chunks
to service_role;

grant all on table public.document_ingestion_jobs
to service_role;


-- 9. FONCTION DE RECHERCHE VECTORIELLE
-- ============================================================

create or replace function public.match_document_chunks(
  p_mutuelle_id uuid,
  p_query_embedding extensions.vector(1024),
  p_match_count integer default 8,
  p_match_threshold double precision default 0.20
)
returns table (
  chunk_id uuid,
  document_id uuid,
  mutuelle_id uuid,
  content text,
  metadata jsonb,
  similarity double precision
)
language sql
stable
security definer
set search_path = ''
as $function$

  select
    c.id as chunk_id,
    c.document_id,
    c.mutuelle_id,
    c.content,
    c.metadata,

    (
      1 - (
        c.embedding OPERATOR(extensions.<=>) p_query_embedding
      )
    )::double precision as similarity

  from public.document_chunks c

  inner join public.documents d
    on d.id = c.document_id
   and d.mutuelle_id = c.mutuelle_id

  where
    p_mutuelle_id is not null

    and c.mutuelle_id = p_mutuelle_id

    and d.status = 'published'

    and c.embedding is not null

    and (
      1 - (
        c.embedding OPERATOR(extensions.<=>) p_query_embedding
      )
    ) >= p_match_threshold

  order by
    c.embedding OPERATOR(extensions.<=>) p_query_embedding

  limit greatest(
    1,
    least(
      coalesce(p_match_count, 8),
      20
    )
  );

$function$;


-- 10. PRIVILEGES DE LA FONCTION
-- ============================================================

revoke all on function public.match_document_chunks(
  uuid,
  extensions.vector,
  integer,
  double precision
)
from public, anon, authenticated;

grant execute on function public.match_document_chunks(
  uuid,
  extensions.vector,
  integer,
  double precision
)
to service_role;


-- 11. COMMENTAIRES DOCUMENTAIRES
-- ============================================================

comment on table public.document_chunks is
  'Espro RAG : fragments documentaires et embeddings Cloudflare BGE-M3. AccÃ¨s serveur uniquement.';

comment on table public.document_ingestion_jobs is
  'Espro RAG : file de traitement et indexation des documents.';

comment on function public.match_document_chunks(
  uuid,
  extensions.vector,
  integer,
  double precision
) is
  'Recherche vectorielle isolÃ©e par mutuelle, limitÃ©e aux documents publiÃ©s.';


-- ============================================================
-- FIN DE LA MIGRATION ESPRO RAG - PHASE 1
-- NE PAS APPLIQUER AVANT VALIDATION FINALE
-- ============================================================

