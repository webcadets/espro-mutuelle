
export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

export interface DocumentChunk {
  index: number;
  content: string;
  charCount: number;
  tokenEstimate: number;
}

const DEFAULT_MAX_CHARS = 3000;
const DEFAULT_OVERLAP_CHARS = 400;

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function isResolutionHeading(text: string): boolean {
  return /(?:PREMIERE|DEUXIEME|TROISIEME|QUATRIEME|CINQUIEME|SIXIEME|SEPTIEME|HUITIEME|NEUVIEME|DIXIEME|ONZIEME|DOUZIEME|TREIZIEME|QUATORZIEME|QUINZIEME|SEIZIEME|DIX[- ]SEPTIEME|DIX[- ]HUITIEME|DIX[- ]NEUVIEME|VINGT(?:[- ]ET[- ]UNIEME)?)[\s-]*RESOLUTION/i.test(text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}

function splitLongUnit(text: string, maxChars: number): string[] {
  const parts: string[] = [];
  let remaining = text.trim();

  while (remaining.length > maxChars) {
    let cut = remaining.lastIndexOf("\n", maxChars);

    if (cut < maxChars * 0.5) {
      const sentence = remaining.lastIndexOf(". ", maxChars - 1);
      cut = sentence < 0 ? -1 : sentence + 1;
    }

    if (cut < maxChars * 0.5) {
      cut = remaining.lastIndexOf(" ", maxChars);
    }

    if (cut < maxChars * 0.5) {
      cut = maxChars;
      // Do not split a UTF-16 surrogate pair.
      if (/[\uD800-\uDBFF]/.test(remaining.charAt(cut - 1))) cut--;
    }

    parts.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining) parts.push(remaining);

  return parts;
}

/**
 * Regroupe les paragraphes appartenant à une même résolution.
 * Les tableaux extraits en paragraphes séparés restent avec
 * la résolution qui les introduit.
 */
function extractUnits(text: string, maxChars: number): string[] {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();

  const paragraphs = normalized
    .split(/\n\s*\n/)
    .map(value => value.trim())
    .filter(Boolean);

  const units: string[] = [];
  let currentResolution: string[] = [];

  function saveResolution(): void {
    if (currentResolution.length === 0) return;

    const content = currentResolution.join("\n\n").trim();

    units.push(
      ...(content.length > maxChars
        ? splitLongUnit(content, maxChars)
        : [content])
    );

    currentResolution = [];
  }

  for (const paragraph of paragraphs) {
    if (isResolutionHeading(paragraph)) {
      saveResolution();
      currentResolution.push(paragraph);
      continue;
    }

    if (currentResolution.length > 0) {
      currentResolution.push(paragraph);
    } else {
      units.push(
        ...(paragraph.length > maxChars
          ? splitLongUnit(paragraph, maxChars)
          : [paragraph])
      );
    }
  }

  saveResolution();

  return units;
}

export function chunkDocument(
  text: string,
  options: ChunkOptions = {}
): DocumentChunk[] {
  if (!text || !text.trim()) return [];

  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars =
    options.overlapChars ?? DEFAULT_OVERLAP_CHARS;

  if (!Number.isInteger(maxChars) || maxChars < 500) {
    throw new Error("maxChars doit être au minimum de 500.");
  }

  if (!Number.isInteger(overlapChars) || overlapChars < 0 || overlapChars >= maxChars) {
    throw new Error("Valeur overlapChars invalide.");
  }

  const units = extractUnits(text, maxChars);
  const chunks: DocumentChunk[] = [];

  let currentUnits: string[] = [];
  let currentLength = 0;

  function save(): void {
    const content = currentUnits.join("\n\n").trim();

    if (!content) return;

    chunks.push({
      index: chunks.length,
      content,
      charCount: content.length,
      tokenEstimate: estimateTokens(content)
    });
  }

  function getOverlap(): string[] {
    const selected: string[] = [];
    let length = 0;

    for (let i = currentUnits.length - 1; i >= 0; i--) {
      const unit = currentUnits[i];
      const addedLength = unit.length + 2;

      if (length + addedLength > overlapChars) break;

      selected.unshift(unit);
      length += addedLength;
    }

    return selected;
  }

  for (const unit of units) {
    const addedLength = unit.length + 2;

    if (
      currentUnits.length > 0 &&
      currentLength + addedLength - 2 > maxChars
    ) {
      const overlap = getOverlap();

      save();

      currentUnits = overlap;
      while (currentUnits.length && currentUnits.join("\n\n").length + 2 + unit.length > maxChars) currentUnits.shift();
      currentLength = overlap.reduce(
        (total, item) => total + item.length + 2,
        0
      );
    }

    currentUnits.push(unit);
    currentLength += addedLength;
  }

  save();

  return chunks;
}
