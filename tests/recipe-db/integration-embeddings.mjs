// Synthetic-only integration recipe. No production Supabase connection.
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { extractDocument } from '../../workers/document-worker/dist/extractors/documentExtractor.js';
import { chunkDocument } from '../../workers/document-worker/dist/Processing/chunker.js';

assert.equal(process.env.ESPRO_FREE_QUOTA_VERIFIED, 'yes', 'Verify free quota before running');
assert.ok(process.env.CLOUDFLARE_API_TOKEN, 'Temporary AI token required');
assert.ok(/^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID ?? ''), 'Account ID required');
process.env.SUPABASE_URL = 'http://127.0.0.1:1';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-unused';
process.env.WORKER_SHARED_SECRET = 'synthetic-unused';
process.env.RAG_INDEXING_ENABLED = 'false';
process.env.CLOUDFLARE_EMBEDDING_MODEL = '@cf/baai/bge-m3';
const { generateEmbeddings } = await import('../../workers/document-worker/dist/Processing/embedding.js');
const samples = [
  ['a', 'Cotisation fictive AZUR : 12000 FCFA par mois.'],
  ['b', 'Epargne fictive CORAIL : versement de 100000 FCFA.']
];
const chunks = [];
for (const [tenant, text] of samples) {
  const extracted = await extractDocument(Buffer.from(text), 'synthetic.txt');
  for (const chunk of chunkDocument(extracted.text)) chunks.push({tenant, ...chunk});
}
assert.equal(chunks.length, 2);
const embeddings = await generateEmbeddings(chunks.map(c => c.content));
assert.equal(embeddings.length, 2);
const db = await PGlite.create({extensions:{vector}});
try {
  await db.exec('create extension vector; create table fragments(tenant text, content text, embedding vector(1024))');
  for (let i=0;i<chunks.length;i++) {
    const e=embeddings[i].embedding;
    assert.equal(e.length,1024);
    assert.ok(e.every(Number.isFinite) && e.some(n=>n!==0));
    await db.query('insert into fragments values ($1,$2,$3::vector)',[chunks[i].tenant,chunks[i].content,JSON.stringify(e)]);
  }
  const result=await db.query('select tenant,content,1-(embedding <=> $1::vector) as similarity from fragments where tenant=$2 order by embedding <=> $1::vector',[JSON.stringify(embeddings[0].embedding),'a']);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].tenant,'a');
  assert.ok(result.rows[0].content.includes('12000'));
  assert.ok(result.rows[0].similarity>0.99);
  console.log('PASS extraction, chunking, real BGE-M3 embeddings, local pgvector insertion and tenant-filtered retrieval');
} finally { await db.close(); }
