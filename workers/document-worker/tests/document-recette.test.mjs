// Recette réelle des extracteurs compilés ESPRO, avec documents entièrement fictifs.
// Depuis workers/document-worker : npm run build && node --test --test-concurrency=1 tests/document-recette.test.mjs
// Ce module n'importe ni config, ni client Supabase, ni client Cloudflare.
// Tesseract peut télécharger ses données linguistiques publiques lors du premier OCR.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { extractDocument } from '../dist/extractors/documentExtractor.js';
import { chunkDocument } from '../dist/Processing/chunker.js';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures-recette.json', import.meta.url), 'utf8'));
const fixture = name => {
  assert.equal(typeof fixtures[name], 'string', 'Fixture manquante : ' + name);
  return Buffer.from(fixtures[name], 'base64');
};
const normalized = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toUpperCase().replace(/\s+/g,' ').trim();
function contains(text, ...expected) {
  const n = normalized(text);
  for (const marker of expected) assert(n.includes(normalized(marker)), 'Texte attendu absent : ' + marker);
}
function order(text, first, second) {
  const n = normalized(text);
  const a = n.indexOf(normalized(first)), b = n.indexOf(normalized(second));
  assert(a >= 0 && b > a, 'Ordre des contenus incorrect : ' + first + ' / ' + second);
}
const read = name => extractDocument(fixture(name), name);
const ocr = {timeout: 240000};

test('01 TXT : contenu UTF-8', async () => {
  const x = await extractDocument(Buffer.from('Épargne fictive AZUR 3157\n12000 FCFA'), 'texte.txt');
  contains(x.text, 'Épargne fictive AZUR 3157', '12000 FCFA');
});
test('02 CSV : en-tête, guillemets et lignes', async () => {
  const x = await extractDocument(Buffer.from('\uFEFFRubrique,Montant\n"Cotisation, AZUR",12000\nEpargne,100000\n'), 'registre.csv');
  contains(x.text, 'Rubrique', 'Cotisation, AZUR', '12000', '100000');
  assert.equal(x.metadata.rowCount, 2);
  assert.equal(x.metadata.columnCount, 2);
});
test('03 PDF numérique : deux pages et ordre', async () => {
  const x = await read('digital.pdf');
  contains(x.text, 'REGLEMENT AZUR 7315', 'ASSEMBLEE AZUR 9021');
  order(x.text, 'REGLEMENT AZUR 7315', 'ASSEMBLEE AZUR 9021');
  assert.equal(x.metadata.pageCount, 2);
  assert.equal(x.metadata.extractionMethod, 'text');
  assert.deepEqual(x.metadata.ocrPages, []);
});
test('04 PDF scanné : véritable OCR', ocr, async () => {
  const x = await read('scanned.pdf');
  contains(x.text, 'EPARGNE AZUR 8427');
  assert.equal(x.metadata.pageCount, 1);
  assert.equal(x.metadata.extractionMethod, 'OCR');
  assert.deepEqual(x.metadata.ocrPages, [1]);
});
test('05 PDF mixte : page numérique et page scannée', ocr, async () => {
  const x = await read('mixed.pdf');
  contains(x.text, 'REGLEMENT AZUR 7315', 'EPARGNE AZUR 8427');
  order(x.text, 'REGLEMENT AZUR 7315', 'EPARGNE AZUR 8427');
  assert.equal(x.metadata.pageCount, 2);
  assert.equal(x.metadata.extractionMethod, 'mixed');
  assert.deepEqual(x.metadata.ocrPages, [2]);
});
test('06 DOCX : titre, paragraphe et tableau', async () => {
  const x = await read('statuts.docx');
  contains(x.text, 'STATUTS AZUR 3157', '12000 FCFA', 'Solidarite', '45000');
});
test('07 XLSX : deux feuilles, valeurs et noms', async () => {
  const x = await read('bilan.xlsx');
  contains(x.text, 'COTISATION AZUR 5163', '12000', 'EPARGNE AZUR 8427', '100000');
  assert.equal(x.metadata.sheetCount, 2);
  assert.deepEqual(x.metadata.sheetNames, ['Cotisations', 'Epargne']);
});
test('08 XLS : format binaire BIFF8 réel (généré localement par SheetJS)', async () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Rubrique','Montant'],['SOLIDARITE AZUR 6218',45000]]), 'Budget');
  const data = XLSX.write(wb, {bookType:'biff8',type:'buffer'});
  assert.equal(Buffer.from(data).subarray(0,8).toString('hex'), 'd0cf11e0a1b11ae1');
  const x = await extractDocument(Buffer.from(data), 'budget.xls');
  contains(x.text, 'SOLIDARITE AZUR 6218', '45000');
  assert.deepEqual(x.metadata.sheetNames, ['Budget']);
});
test('09 PPTX : deux diapositives, texte et ordre', async () => {
  const x = await read('bilan.pptx');
  contains(x.text, 'BILAN AZUR 4712', 'PROJET AZUR 8546', '50000 FCFA');
  order(x.text, 'BILAN AZUR 4712', 'PROJET AZUR 8546');
  assert.equal(x.metadata.format,'pptx');
});
test('10 PNG : véritable OCR', ocr, async () => {
  const x = await read('scan.png');
  contains(x.text, 'EPARGNE AZUR 8427');
  assert.equal(x.metadata.language,'fra+eng');
});
test('11 JPG : véritable OCR', ocr, async () => {
  const x = await read('scan.jpg');
  contains(x.text, 'SOLIDARITE AZUR 6218');
  assert.equal(x.metadata.language,'fra+eng');
});
test('12 fichier vide rejeté', async () => {
  await assert.rejects(() => extractDocument(Buffer.alloc(0), 'vide.txt'));
});
test('13 format non pris en charge rejeté', async () => {
  await assert.rejects(() => extractDocument(Buffer.from('ESPRO'), 'test.exe'));
});
test('14 PDF corrompu rejeté', async () => {
  await assert.rejects(() => extractDocument(Buffer.from('%PDF-1.7\ninvalid\n'), 'invalide.pdf'));
});
test('15 DOCX corrompu rejeté', async () => {
  await assert.rejects(() => extractDocument(Buffer.from('not-a-zip'), 'invalide.docx'));
});
test('16 XLSX ZIP tronqué rejeté', async () => {
  await assert.rejects(() => extractDocument(Buffer.from([0x50,0x4b,0x03,0x04,0xff]), 'invalide.xlsx'));
});
test('17 découpage du texte extrait : ordre, limite, ponctuation', async () => {
  const x = await read('statuts.docx');
  const long = x.text + '\n\n' + 'a'.repeat(400) + '. ' + 'b'.repeat(400) + '\n\nFIN AZUR 9164';
  const chunks = chunkDocument(long, {maxChars:500, overlapChars:0});
  assert(chunks.length > 1);
  for (const [i,c] of chunks.entries()) {
    assert.equal(c.index,i);
    assert.equal(c.charCount,c.content.length);
    assert(c.charCount > 0 && c.charCount <= 500);
  }
  const joined = chunks.map(c=>c.content).join(' ');
  contains(joined, 'STATUTS AZUR 3157','FIN AZUR 9164');
  assert(joined.includes('a'.repeat(400)+'.'));
});
// Ces deux cas exigent le comportement cible; l'audit a déjà identifié des
// limites possibles. Ils peuvent échouer et ne doivent PAS être ignorés.
test('18 PDF : page blanche intermédiaire sans perte de contenu', ocr, async () => {
  const x = await read('blank-middle.pdf');
  assert.equal(x.metadata.pageCount,3);
  order(x.text,'REGLEMENT AZUR 7315','ASSEMBLEE AZUR 9021');
});
test('19 PDF : texte et image sur la même page', ocr, async () => {
  const x = await read('samepage.pdf');
  contains(x.text,'REGLEMENT AZUR 7315','EPARGNE AZUR 8427');
});
test('20 DOC ancien : fixture binaire indépendante à fournir', {skip:true}, () => {});
test('21 PPT ancien : fixture binaire indépendante à fournir', {skip:true}, () => {});
