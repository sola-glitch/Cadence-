import { Deck, Flashcard } from '../types/flashcards';

export interface ParsedCardDraft {
  front: string;
  back: string;
  hint?: string;
}

export interface ImportParseResult {
  cards: ParsedCardDraft[];
  detectedFormat: 'json' | 'tsv' | 'csv' | 'colon' | 'semicolon';
  suggestedDeckTitle?: string;
  suggestedTopic?: string;
  suggestedDescription?: string;
  errors: string[];
}

/**
 * Parses CSV, TSV (Anki), semicolon, double-colon text, or JSON deck exports
 * into normalized card drafts.
 */
export function parseDeckImport(
  rawInput: string,
  options: { skipHeaderRow?: boolean } = {},
): ImportParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { cards: [], detectedFormat: 'csv', errors: [] };
  }

  // 1. Try JSON first if input starts with { or [
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const rawCards: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.cards)
          ? parsed.cards
          : [];

      const cards: ParsedCardDraft[] = [];
      for (const item of rawCards) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const front = String(
            rec.front ?? rec.question ?? rec.prompt ?? rec.term ?? '',
          ).trim();
          const back = String(
            rec.back ?? rec.answer ?? rec.definition ?? rec.meaning ?? '',
          ).trim();
          const hint = rec.hint ? String(rec.hint).trim() : undefined;
          if (front && back) {
            cards.push({ front, back, ...(hint ? { hint } : {}) });
          }
        }
      }

      if (cards.length > 0) {
        return {
          cards,
          detectedFormat: 'json',
          suggestedDeckTitle:
            !Array.isArray(parsed) && typeof parsed.title === 'string'
              ? parsed.title
              : undefined,
          suggestedTopic:
            !Array.isArray(parsed) && typeof parsed.topic === 'string'
              ? parsed.topic
              : undefined,
          suggestedDescription:
            !Array.isArray(parsed) && typeof parsed.description === 'string'
              ? parsed.description
              : undefined,
          errors: [],
        };
      }
    } catch {
      // Fall through to delimited parsing if invalid JSON
    }
  }

  // 2. Detect delimiter on non-empty, non-comment lines
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0 && !line.trim().startsWith('#'));

  if (lines.length === 0) {
    return { cards: [], detectedFormat: 'csv', errors: ['No card lines found.'] };
  }

  const sample = lines.slice(0, 5).join('\n');
  let detectedFormat: ImportParseResult['detectedFormat'] = 'csv';

  if (sample.includes('\t')) {
    detectedFormat = 'tsv';
  } else if (sample.includes('::')) {
    detectedFormat = 'colon';
  } else if (
    lines.every((l) => l.includes(';') && !l.includes(',')) ||
    (sample.match(/;/g)?.length ?? 0) > (sample.match(/,/g)?.length ?? 0)
  ) {
    detectedFormat = 'semicolon';
  } else {
    detectedFormat = 'csv';
  }

  const cards: ParsedCardDraft[] = [];
  const errors: string[] = [];

  if (detectedFormat === 'colon') {
    lines.forEach((line, idx) => {
      const parts = line.split('::');
      if (parts.length < 2) {
        errors.push(`Line ${idx + 1}: missing "::" separator.`);
        return;
      }
      const front = parts[0].trim();
      const back = parts[1].trim();
      const hint = parts[2]?.trim();
      if (front && back) {
        cards.push({ front, back, ...(hint ? { hint } : {}) });
      }
    });
  } else {
    const delimiter =
      detectedFormat === 'tsv'
        ? '\t'
        : detectedFormat === 'semicolon'
          ? ';'
          : ',';

    const rows = parseDelimitedRows(trimmed, delimiter);
    rows.forEach((cols, idx) => {
      if (cols.length === 0 || cols.every((c) => !c.trim())) return;
      if (cols[0].trim().startsWith('#')) return;

      if (
        idx === 0 &&
        options.skipHeaderRow !== false &&
        isLikelyHeaderRow(cols[0], cols[1] ?? '')
      ) {
        return;
      }

      if (cols.length < 2) {
        errors.push(`Row ${idx + 1}: expected at least 2 columns (front, back).`);
        return;
      }

      const front = cols[0].trim();
      const back = cols[1].trim();
      const hint = cols[2]?.trim();

      if (!front || !back) {
        errors.push(`Row ${idx + 1}: front or back text is empty.`);
        return;
      }

      cards.push({ front, back, ...(hint ? { hint } : {}) });
    });
  }

  return {
    cards,
    detectedFormat,
    errors,
  };
}

function isLikelyHeaderRow(col1: string, col2: string): boolean {
  const a = col1.trim().toLowerCase();
  const b = col2.trim().toLowerCase();
  const frontHeaders = new Set(['front', 'question', 'prompt', 'term', 'word']);
  const backHeaders = new Set(['back', 'answer', 'definition', 'meaning', 'translation']);
  return frontHeaders.has(a) && backHeaders.has(b);
}

/**
 * RFC-4180 compliant delimited parser supporting quoted multiline fields.
 */
function parseDelimitedRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else {
      if (char === '"' && field.length === 0) {
        inQuotes = true;
      } else if (char === delimiter) {
        row.push(field);
        field = '';
      } else if (char === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function exportDeckToJson(deck: Deck, cards: Flashcard[]): string {
  return JSON.stringify(
    {
      title: deck.title,
      topic: deck.topic,
      description: deck.description,
      exportedAt: new Date().toISOString(),
      cards: cards.map((c) => ({
        front: c.front,
        back: c.back,
        ...(c.hint ? { hint: c.hint } : {}),
      })),
    },
    null,
    2,
  );
}

export function exportDeckToCsv(cards: Flashcard[]): string {
  const escapeCsv = (val: string) => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  const header = 'front,back,hint';
  const rows = cards.map((c) =>
    [escapeCsv(c.front), escapeCsv(c.back), escapeCsv(c.hint ?? '')].join(','),
  );
  return [header, ...rows].join('\n');
}
