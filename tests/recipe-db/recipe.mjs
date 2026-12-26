import {PGlite} from '@electric-sql/pglite';
import {vector} from '@electric-sql/pglite-pgvector';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
const db=await PGlite.create({extensions:{vector,pgcrypto}});
const dir=new URL('../../supabase/migrations/',import.meta.url);
await db.exec(`
create schema auth; create schema storage; create schema extensions;
create role anon; create role authenticated; create role service_role bypassrls;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role',true),'') $$;
create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(id uuid default gen_random_uuid() primary key,bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name,'/'))[array_length(string_to_array(name,'/'),1)] $$;
grant usage on schema auth,storage,extensions to anon,authenticated,service_role;
grant all on storage.objects to authenticated,service_role;
alter default privileges in schema public grant select,insert,update,delete on tables to authenticated,service_role;
`);
for(const f of fs.readdirSync(dir).sort()) {
 try{await db.exec(fs.readFileSync(new URL(f,dir),'utf8').replace(/^\uFEFF/,''));console.log('PASS migration',f)}
 catch(e){console.log('FAIL migration',f,e.message,e.detail||'');await db.close();process.exit(1)}
}
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',u='33333333-3333-4333-8333-333333333333',v='44444444-4444-4444-8444-444444444444',doc='55555555-5555-4555-8555-555555555555',docB='66666666-6666-4666-8666-666666666666';
await db.exec(`insert into public.mutuelles(id,name,slug,custom_link_slug) values ('${a}','Test A','test-a','test-a'),('${b}','Test B','test-b','test-b');
insert into auth.users(id,raw_user_meta_data) values ('${u}','{"role":"super_admin"}'),('${v}','{}');
update public.profiles set mutuelle_id='${a}',role='mutuelle_admin' where id='${u}';
update public.profiles set mutuelle_id='${b}' where id='${v}';
insert into public.documents(id,mutuelle_id,title,file_path,status) values ('${doc}','${a}','Règlement fictif','${a}/test.txt','published'),('${docB}','${b}','Secret fictif','${b}/test.txt','published');`);
const query=async(sql,params=[]) => (await db.query(sql,params)).rows;
function check(ok,name){if(!ok)throw new Error('FAIL '+name);console.log('PASS',name)}
check((await query('select count(*)::int n from public.document_ingestion_jobs'))[0].n===2,'publication queues both');
let claim=(await query('select public.rag_claim_job() job'))[0].job;
check(!!claim.lease_token,'claim returns lease');
let invalid=await query('select public.rag_finish_job($1,$2,$3,$4::jsonb) ok',[claim.job_id,b,'checksum',JSON.stringify([{index:0,content:'fiction',embedding:Array(1024).fill(0.1),metadata:{embedding_model:'synthetic'}}])]);
check(invalid[0].ok===false,'incorrect lease rejected');
let completed=await query('select public.rag_finish_job($1,$2,$3,$4::jsonb) ok',[claim.job_id,claim.lease_token,'checksum',JSON.stringify([{index:0,content:'fiction',embedding:Array(1024).fill(0.1),metadata:{embedding_model:'synthetic'}}])]);
check(completed[0].ok===true,'valid lease finalizes');
const vec=JSON.stringify(Array(1024).fill(.1));
check((await query('select * from public.match_document_chunks($1,$2::extensions.vector,8,0.35)',[claim.mutuelle_id,vec])).length===1,'vector search same tenant');
check((await query('select * from public.match_document_chunks($1,$2::extensions.vector,8,0.35)',[claim.mutuelle_id===a?b:a,vec])).length===0,'vector search cross tenant denied');
await db.exec(`update public.documents set status='archived' where id='${claim.document_id}'`);
check((await query('select * from public.match_document_chunks($1,$2::extensions.vector,8,0.35)',[claim.mutuelle_id,vec])).length===0,'archive excludes search');
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${v}',false),set_config('request.jwt.claim.role','authenticated',false)`);
let rejected=false;try{await db.exec(`update public.profiles set role='super_admin' where id='${v}'`)}catch{rejected=true}
check(rejected,'self role escalation rejected');
rejected=false;try{await query('select public.rag_claim_job()')}catch{rejected=true}
check(rejected,'authenticated cannot claim service job');
await db.exec('reset role');

await db.exec('reset role');
const target=claim.document_id;
await db.query("update public.documents set status='published' where id=$1",[target]);
const pending=await query("select id from public.document_ingestion_jobs where document_id=$1 and status='pending'",[target]);
check(pending.length===1,'republish queues exactly one job');
await db.query("update public.documents set title='Titre modifié' where id=$1",[target]);
check((await query("select id from public.document_ingestion_jobs where document_id=$1 and status='pending'",[target])).length===1,'metadata update does not duplicate job');
const next=(await query('select public.rag_claim_job($1) job',[pending[0].id]))[0].job;
const payload=JSON.stringify([{index:0,content:'nouveau contenu fictif',embedding:Array(1024).fill(.2),metadata:{embedding_model:'synthetic'}}]);
check((await query('select public.rag_finish_job($1,$2,$3,$4::jsonb) ok',[next.job_id,claim.lease_token,'new',payload]))[0].ok===false,'old lease cannot finalize new job');
check((await query('select public.rag_finish_job($1,$2,$3,$4::jsonb) ok',[next.job_id,next.lease_token,'new',payload]))[0].ok===true,'republished document indexed');
const chunks=await query('select content from public.document_chunks where document_id=$1',[target]);
check(chunks.length===1 && chunks[0].content==='nouveau contenu fictif','no stale or duplicate fragments');
await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','"+v+"',false),set_config('request.jwt.claim.role','authenticated',false)");
rejected=false;try{await query('select * from public.match_document_chunks($1,$2::extensions.vector,8,0.35)',[a,vec])}catch{rejected=true}
check(rejected,'authenticated cannot invoke privileged vector search');
await db.exec('reset role');
await db.close();
