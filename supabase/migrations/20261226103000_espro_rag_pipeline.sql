-- Apply only after verifying the existing 20261201090000 foundation.
-- All queue/index RPCs are server-only. One transaction per claim/finalization.
alter table public.document_ingestion_jobs add column if not exists lease_token uuid;

-- Prevent user-controlled tenant/role escalation through profile metadata or self edits.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (new.id, 'mutualist', new.raw_user_meta_data->>'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.rag_guard_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.role() = 'authenticated' and not public.is_super_admin()
     and (new.role is distinct from old.role or new.mutuelle_id is distinct from old.mutuelle_id
          or new.is_active is distinct from old.is_active or new.id is distinct from old.id) then
    raise exception 'Changement de profil réservé au serveur.';
  end if;
  return new;
end;
$$;
drop trigger if exists rag_guard_profile on public.profiles;
create trigger rag_guard_profile before update on public.profiles
for each row execute function public.rag_guard_profile();

-- Restrict publication and deletion to the same tenant's active staff.
drop policy if exists documents_update on public.documents;
create policy documents_update on public.documents for update to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.is_active
 and (p.role='super_admin' or (p.mutuelle_id=documents.mutuelle_id and p.role in ('mutuelle_admin','support_agent')))))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.is_active
 and (p.role='super_admin' or (p.mutuelle_id=documents.mutuelle_id and p.role in ('mutuelle_admin','support_agent')))));
drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents for delete to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.is_active
 and (p.role='super_admin' or (p.mutuelle_id=documents.mutuelle_id and p.role in ('mutuelle_admin','support_agent')))));
drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.is_active
 and (p.role='super_admin' or (p.mutuelle_id=documents.mutuelle_id and p.role in ('mutuelle_admin','support_agent')))));

-- Keep the separate branding read policy; document files cannot cross tenants.
drop policy if exists docs_select_own on storage.objects;
create policy docs_select_own on storage.objects for select to authenticated
using (bucket_id='mutuelle-docs' and exists (
 select 1 from public.profiles p where p.id=auth.uid() and p.is_active and
 (p.role='super_admin' or ((storage.foldername(name))[1]=p.mutuelle_id::text
  and (p.role in ('mutuelle_admin','support_agent') or exists (
    select 1 from public.documents d where d.mutuelle_id=p.mutuelle_id
    and d.file_path=storage.objects.name and d.status='published'))))));

-- Prevent forged indexing state. Invalidate when published file/version changes.
create or replace function public.rag_prepare_document()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if split_part(new.file_path,'/',1) <> new.mutuelle_id::text then
    raise exception 'Chemin documentaire hors mutuelle.';
  end if;
  if tg_op='INSERT' then
    new.ingestion_status := case when new.status='published' then 'pending' else 'skipped' end;
    new.ingestion_error := null; new.indexed_at := null; new.content_checksum := null;
  else
    if new.mutuelle_id is distinct from old.mutuelle_id then
      raise exception 'Le rattachement documentaire est immuable.';
    end if;
    if new.status is distinct from old.status or new.file_path is distinct from old.file_path
       or new.version is distinct from old.version then
      new.ingestion_status := case when new.status='published' then 'pending' else 'skipped' end;
      new.ingestion_error := null; new.indexed_at := null; new.content_checksum := null;
    elsif current_user in ('authenticated','anon') then
      new.ingestion_status := old.ingestion_status; new.ingestion_error := old.ingestion_error;
      new.indexed_at := old.indexed_at; new.content_checksum := old.content_checksum;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.rag_enqueue_document()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if tg_op='UPDATE' then
    if new.status is not distinct from old.status and new.file_path is not distinct from old.file_path
       and new.version is not distinct from old.version then return new; end if;
    update public.document_ingestion_jobs set status='failed', last_error='Document modifié ou archivé',
      lease_token=null, completed_at=now(), updated_at=now()
      where document_id=new.id and status in ('pending','processing');
    delete from public.document_chunks where document_id=new.id and mutuelle_id=new.mutuelle_id;
  end if;
  if new.status='published' then
    insert into public.document_ingestion_jobs(document_id,mutuelle_id)
    values(new.id,new.mutuelle_id) on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists rag_prepare_document on public.documents;
create trigger rag_prepare_document before insert or update on public.documents
for each row execute function public.rag_prepare_document();
drop trigger if exists rag_enqueue_document on public.documents;
create trigger rag_enqueue_document after insert or update on public.documents
for each row execute function public.rag_enqueue_document();

-- Backfill only published, unindexed documents, without duplicating existing jobs.
insert into public.document_ingestion_jobs(document_id,mutuelle_id)
select d.id,d.mutuelle_id from public.documents d
where d.status='published' and d.ingestion_status='pending'
on conflict do nothing;

-- A 30-minute lease is reclaimed on a later poll. The token fences stale workers.
create or replace function public.rag_claim_job(p_job_id uuid default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_job public.document_ingestion_jobs%rowtype;
  v_doc public.documents%rowtype;
  v_id uuid;
begin
  select d.* into v_doc from public.documents d
  join public.document_ingestion_jobs j on j.document_id=d.id and j.mutuelle_id=d.mutuelle_id
  where d.status='published' and (p_job_id is null or j.id=p_job_id)
    and (j.status='pending' or (j.status='processing' and
         (j.locked_at is null or j.locked_at < now()-interval '30 minutes')))
  order by j.created_at limit 1 for update of d skip locked;
  if not found then return null; end if;
  select j.* into v_job from public.document_ingestion_jobs j
  where j.document_id=v_doc.id and j.mutuelle_id=v_doc.mutuelle_id
    and (p_job_id is null or j.id=p_job_id)
    and (j.status='pending' or (j.status='processing' and
         (j.locked_at is null or j.locked_at < now()-interval '30 minutes')))
  order by j.created_at limit 1 for update skip locked;
  if not found then return null; end if;
  if v_job.attempts>=3 then
    update public.document_ingestion_jobs set status='failed', lease_token=null,
       last_error='Nombre maximal de tentatives atteint', completed_at=now(),updated_at=now() where id=v_job.id;
    update public.documents set ingestion_status='failed',ingestion_error='Nombre maximal de tentatives atteint' where id=v_doc.id;
    return null;
  end if;
  update public.document_ingestion_jobs set status='processing',attempts=attempts+1,
    locked_at=now(),started_at=now(),completed_at=null,last_error=null,
    lease_token=gen_random_uuid(),updated_at=now() where id=v_job.id returning * into v_job;
  update public.documents set ingestion_status='processing',ingestion_error=null where id=v_doc.id;
  return jsonb_build_object('job_id',v_job.id,'document_id',v_doc.id,'mutuelle_id',v_doc.mutuelle_id,
    'file_path',v_doc.file_path,'file_size',v_doc.file_size,'lease_token',v_job.lease_token);
end;
$$;

create or replace function public.rag_finish_job(p_job_id uuid,p_lease_token uuid,p_checksum text,p_chunks jsonb)
returns boolean language plpgsql security definer set search_path=''
as $$
declare
  v_job public.document_ingestion_jobs%rowtype;
  v_doc public.documents%rowtype;
begin
  select d.* into v_doc from public.documents d join public.document_ingestion_jobs j
    on j.document_id=d.id and j.mutuelle_id=d.mutuelle_id where j.id=p_job_id for update of d;
  if not found or v_doc.status<>'published' then return false; end if;
  select * into v_job from public.document_ingestion_jobs where id=p_job_id for update;
  if not found or v_job.status<>'processing' or v_job.lease_token is distinct from p_lease_token
    or p_lease_token is null or v_job.locked_at < now()-interval '30 minutes' then return false; end if;
  if jsonb_typeof(p_chunks) is distinct from 'array' or jsonb_array_length(p_chunks) not between 1 and 1000
     or p_checksum is null then raise exception 'Fragments invalides'; end if;
  delete from public.document_chunks where document_id=v_doc.id and mutuelle_id=v_doc.mutuelle_id;
  insert into public.document_chunks(document_id,mutuelle_id,chunk_index,content,embedding,metadata,content_checksum)
    select v_doc.id,v_doc.mutuelle_id,(c->>'index')::integer,c->>'content',
      (c->'embedding')::text::extensions.vector(1024),coalesce(c->'metadata','{}'::jsonb),p_checksum
    from jsonb_array_elements(p_chunks) c;
  if exists (select 1 from public.document_chunks where document_id=v_doc.id and
    (embedding is null or length(trim(content))=0)) then raise exception 'Fragment vide'; end if;
  update public.documents set ingestion_status='completed',ingestion_error=null,indexed_at=now(),content_checksum=p_checksum where id=v_doc.id;
  update public.document_ingestion_jobs set status='completed',lease_token=null,completed_at=now(),updated_at=now() where id=v_job.id;
  return true;
end;
$$;

create or replace function public.rag_fail_job(p_job_id uuid,p_lease_token uuid,p_error text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_job public.document_ingestion_jobs%rowtype; v_doc public.documents%rowtype;
begin
  select d.* into v_doc from public.documents d join public.document_ingestion_jobs j
    on j.document_id=d.id and j.mutuelle_id=d.mutuelle_id where j.id=p_job_id for update of d;
  if not found then return false; end if;
  select * into v_job from public.document_ingestion_jobs where id=p_job_id for update;
  if not found or v_job.status<>'processing' or p_lease_token is null
     or v_job.lease_token is distinct from p_lease_token then return false; end if;
  update public.document_ingestion_jobs set status='failed',lease_token=null,last_error=left(p_error,300),
    completed_at=now(),updated_at=now() where id=v_job.id;
  update public.documents set ingestion_status='failed',ingestion_error=left(p_error,300) where id=v_doc.id;
  return true;
end;
$$;

-- Retry only via an authorized admin action; never automatically loop failed jobs.
create or replace function public.rag_retry_document(p_document_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_doc public.documents%rowtype;
begin
  select * into v_doc from public.documents where id=p_document_id for update;
  if not found or v_doc.status<>'published' or not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.is_active and
    (p.role='super_admin' or (p.mutuelle_id=v_doc.mutuelle_id and p.role in ('mutuelle_admin','support_agent'))))
  then return false; end if;
  if exists (select 1 from public.document_ingestion_jobs where document_id=v_doc.id and status in ('pending','processing')) then return false; end if;
  insert into public.document_ingestion_jobs(document_id,mutuelle_id) values(v_doc.id,v_doc.mutuelle_id);
  update public.documents set ingestion_status='pending',ingestion_error=null,indexed_at=null,content_checksum=null where id=v_doc.id;
  delete from public.document_chunks where document_id=v_doc.id and mutuelle_id=v_doc.mutuelle_id;
  return true;
end;
$$;

create or replace function public.match_document_chunks(
  p_mutuelle_id uuid,p_query_embedding extensions.vector(1024),
  p_match_count integer default 8,p_match_threshold double precision default 0.20
)
returns table(chunk_id uuid,document_id uuid,mutuelle_id uuid,content text,metadata jsonb,similarity double precision)
language sql stable security definer set search_path=''
as $$
 select c.id,c.document_id,c.mutuelle_id,c.content,c.metadata,
  (1-(c.embedding OPERATOR(extensions.<=>) p_query_embedding))::double precision
 from public.document_chunks c join public.documents d on d.id=c.document_id and d.mutuelle_id=c.mutuelle_id
 where c.mutuelle_id=p_mutuelle_id and d.status='published' and d.ingestion_status='completed'
 and split_part(d.file_path,'/',1)=d.mutuelle_id::text
 and c.embedding is not null and p_query_embedding is not null
 and not exists (select 1 from public.document_ingestion_jobs j where j.document_id=d.id and j.status in ('pending','processing'))
 and 1-(c.embedding OPERATOR(extensions.<=>) p_query_embedding)>=p_match_threshold
 order by c.embedding OPERATOR(extensions.<=>) p_query_embedding
 limit greatest(1,least(coalesce(p_match_count,8),20));
$$;

revoke all on function public.rag_claim_job(uuid), public.rag_finish_job(uuid,uuid,text,jsonb),
 public.rag_fail_job(uuid,uuid,text), public.match_document_chunks(uuid,extensions.vector,integer,double precision)
 from public,anon,authenticated;
grant execute on function public.rag_claim_job(uuid), public.rag_finish_job(uuid,uuid,text,jsonb),
 public.rag_fail_job(uuid,uuid,text), public.match_document_chunks(uuid,extensions.vector,integer,double precision) to service_role;
revoke all on function public.rag_retry_document(uuid) from public,anon;
grant execute on function public.rag_retry_document(uuid) to authenticated;
revoke all on function public.rag_prepare_document(),public.rag_enqueue_document(),public.rag_guard_profile() from public,anon,authenticated;
