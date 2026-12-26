import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument } from '../workers/document-worker/src/Processing/chunker.ts';
import { buildContext, parseGroundedResponse, validVector, NO_EVIDENCE } from '../supabase/functions/ai-chat/rag.ts';
test('empty document', () => assert.deepEqual(chunkDocument('  '), []));
test('bounded long chunks, sequential indices', () => {
  const chunks = chunkDocument(Array.from({length: 60}, (_, i) => 'Paragraphe ' + i + ' ' + 'a'.repeat(210)).join('\n\n'), {maxChars:500,overlapChars:250});
  assert.ok(chunks.length > 1);
  chunks.forEach((c,i)=>{assert.equal(c.index,i); assert.ok(c.content.length <= 500); assert.equal(c.charCount,c.content.length);});
  for(let i=0;i<60;i++)assert.ok(chunks.some(c=>c.content.includes('Paragraphe '+i+' ')));
});
test('invalid chunk config',()=>assert.throws(()=>chunkDocument('abc',{maxChars:500,overlapChars:500})));
test('valid vectors only',()=> {
  assert.equal(validVector(Array(1024).fill(1)),true);
  for(const bad of [[],Array(1024).fill(0),Array(1024).fill(Infinity),Array(1023).fill(1)])assert.equal(validVector(bad),false);
});
const context=buildContext([{document_id:'doc',mutuelle_id:'tenant',chunk_id:'chunk',metadata:{chunk_index:2},content:'Document fictif : réunion à midi.',similarity:0.9}],new Map([['doc','Document de test']]));
test('only verified source excerpts',()=>{
  const result=parseGroundedResponse('{"answer":"Réunion à midi [1].","citations":[1,1]}',context);
  assert.equal(result.sources.length,1);
  assert.equal(result.sources[0].excerpt,'Document fictif : réunion à midi.');
  assert.equal(result.sources[0].chunk_index,2);
});
test('invalid or missing citations refuse',()=>{
  for(const raw of ['invalid','{"answer":"inventé","citations":[99]}','{"answer":"inventé","citations":[]}'])
    assert.deepEqual(parseGroundedResponse(raw,context),{answer:NO_EVIDENCE,sources:[]});
});
test('missing title cannot become source',()=>assert.deepEqual(buildContext([{document_id:'unknown',content:'secret'}],new Map()),[]));
