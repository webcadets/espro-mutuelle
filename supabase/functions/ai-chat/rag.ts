export const NO_EVIDENCE = "Je n’ai pas trouvé de passage suffisamment pertinent dans les documents indexés de votre mutuelle.";

export interface Passage {
  chunk_id: string;
  document_id: string;
  mutuelle_id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  similarity: number;
}
export function validVector(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 1024 &&
    value.every(n => typeof n === "number" && Number.isFinite(n)) && value.some(n => n !== 0);
}
export function buildContext(passages: Passage[], titles: Map<string, string>) {
  return passages.filter(p => titles.has(p.document_id) && typeof p.content === "string" && p.content.trim())
    .slice(0,8).map((p,index) => ({
      source: index+1, document_id: p.document_id, title: titles.get(p.document_id)!,
      text: p.content.slice(0,3500), chunk_index: p.metadata?.chunk_index
    }));
}
export type Context = ReturnType<typeof buildContext>;
export function parseGroundedResponse(raw: string, context: Context) {
  const refusal = {answer:NO_EVIDENCE, sources: []};
  try {
    const result=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,""));
    if (typeof result.answer !== "string" || !result.answer.trim() || result.answer.length>12000 ||
        !Array.isArray(result.citations) || !result.citations.length ||
        result.citations.some((i:unknown) => !Number.isInteger(i) || !context.some(p=>p.source===i))) return refusal;
    const ids=[...new Set<number>(result.citations)];
    // Display source numbering from the model, but quote only verified retrieved text.
    const sources=ids.map(i=>{
      const p=context.find(x=>x.source===i)!;
      return {document_id:p.document_id,document_title:p.title,excerpt:p.text.slice(0,600),source_number:p.source,chunk_index:p.chunk_index};
    });
    return {answer:result.answer.trim(),sources};
  } catch { return refusal; }
}
