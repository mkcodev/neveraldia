import type { HistoryAction, Unit } from '@/db/enums';
import quantities from '@/lib/dictionary/quantities.json';
import synonyms from '@/lib/dictionary/synonyms.json';
import unitsDict from '@/lib/dictionary/units.json';
import verbs from '@/lib/dictionary/verbs.json';

export type ParsedAction = Exclude<HistoryAction, never>;

export type ParsedItem = {
  action: ParsedAction;
  /** Singular, normalized product name (no articles). */
  name: string;
  quantity: number;
  unit: Unit;
  /** True when the user gave no amount and 1 was assumed. */
  quantityAssumed: boolean;
  /** The text segment this item came from. */
  raw: string;
};

export type ParseResult = {
  /** `ok`: every segment understood; `partial`: some were not; `unknown`: nothing usable. */
  status: 'ok' | 'partial' | 'unknown';
  items: ParsedItem[];
  /** Segments that could not be understood. */
  unrecognized: string[];
};

const VERB_ACTION = new Map<string, ParsedAction>();
for (const action of ['consumed', 'added', 'frozen', 'thrown'] as const) {
  for (const v of verbs[action]) VERB_ACTION.set(v, action);
}
const FILLERS = new Set(verbs.fillers);
const ARTICLES = new Set(verbs.articles);
const TRAILING = new Set(verbs.trailing);
const NOISE = new Set(verbs.noise);

const UNIT_WORDS = new Map<string, Unit>();
for (const unit of ['ud', 'g', 'kg', 'ml', 'l'] as const) {
  for (const w of unitsDict[unit]) UNIT_WORDS.set(w, unit);
}
const CONTAINERS = new Set(unitsDict.containers);
const NUMBER_WORDS = quantities.words as Record<string, number>;
const FRACTIONS = quantities.fractions as Record<string, number>;
const MULTIPLIERS = quantities.multipliers as Record<string, number>;
const SYNONYMS = synonyms as Record<string, string>;

/** Spanish singular of a normalized word (rules plus the irregular table). */
export function singularize(word: string): string {
  if (SYNONYMS[word]) return SYNONYMS[word];
  if (word.length <= 3) return word;
  if (word.endsWith('ces')) return `${word.slice(0, -3)}z`;
  if (/[lrndzj]es$/.test(word)) return word.slice(0, -2);
  if (/[aeiou]s$/.test(word)) return word.slice(0, -1);
  return word;
}

/** Candidate spellings of a name for matching against the catalogue (as typed, singular, plural). */
export function nameVariants(name: string): string[] {
  const pluralize = (w: string) => (/[aeiou]$/.test(w) ? `${w}s` : `${w}es`);
  const singular = name.split(' ').map(singularize);
  const lastPlural = [...singular.slice(0, -1), pluralize(singular[singular.length - 1])].join(' ');
  const allPlural = singular.map((w) => (w.length > 3 ? pluralize(w) : w)).join(' ');
  return [...new Set([name, singular.join(' '), lastPlural, allPlural])];
}

/** Lowercases, strips accents, keeps decimal separators and splits the text into items. */
function splitSegments(input: string): string[] {
  const text = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(\d)[.,](\d)/g, '$1_$2')
    .replace(/[,;]/g, '|')
    .replace(/[^a-z0-9_|\s]/g, ' ')
    .replace(/_/g, '.')
    .replace(/\b(y|e|ademas|tambien|luego|despues)\b/g, '|');
  return text
    .split('|')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const NUMBER_RE = /^\d+(?:\.\d+)?$/;
const ATTACHED_RE = /^(\d+(?:\.\d+)?)(kg|g|gr|ml|l|cl)$/;

type Amount = { quantity: number; unit: Unit; assumed: boolean; consumed: number };

/** Reads the leading amount ("2", "medio kilo", "una docena de", "500g") and returns tokens used. */
function readAmount(tokens: string[]): Amount {
  const t0 = tokens[0];
  let quantity: number | null = null;
  let i = 0;

  const attached = t0 ? ATTACHED_RE.exec(t0) : null;
  if (attached) {
    const q = Number(attached[1]);
    const u = attached[2] === 'gr' ? 'g' : attached[2];
    if (u === 'cl') return { quantity: q * 10, unit: 'ml', assumed: false, consumed: 1 };
    return { quantity: q, unit: u as Unit, assumed: false, consumed: 1 };
  }
  if (t0 && NUMBER_RE.test(t0)) {
    quantity = Number(t0);
    i = 1;
  } else if (t0 && t0 in FRACTIONS) {
    quantity = FRACTIONS[t0];
    i = 1;
  } else if (t0 && t0 in NUMBER_WORDS) {
    quantity = NUMBER_WORDS[t0];
    i = 1;
    // "un cuarto de kilo": the fraction replaces the leading "un".
    if (tokens[1] && tokens[1] in FRACTIONS) {
      quantity = FRACTIONS[tokens[1]];
      i = 2;
    }
  }
  if (
    tokens[i] === 'de' &&
    tokens[i + 1] &&
    (UNIT_WORDS.has(tokens[i + 1]) || tokens[i + 1] === 'cl')
  )
    i += 1;

  const t1 = tokens[i];
  let unit: Unit = 'ud';
  let assumed = quantity === null;
  if (t1 === 'cl' && quantity !== null) {
    return { quantity: quantity * 10, unit: 'ml', assumed: false, consumed: i + 1 };
  }
  if (t1 && t1 in MULTIPLIERS) {
    quantity = (quantity ?? 1) * MULTIPLIERS[t1];
    i += 1;
    assumed = false;
  } else if (t1 && UNIT_WORDS.has(t1)) {
    unit = UNIT_WORDS.get(t1) as Unit;
    quantity ??= 1;
    i += 1;
    assumed = false;
  } else if (t1 && CONTAINERS.has(t1) && quantity !== null) {
    i += 1;
    assumed = false;
  } else if (t1 && CONTAINERS.has(t1)) {
    quantity = 1;
    i += 1;
    assumed = false;
  }
  if (quantity === null) {
    // "un poco de" / "algo de": amount unknown.
    return { quantity: 1, unit: 'ud', assumed: true, consumed: 0 };
  }
  if (assumed) assumed = false;
  return { quantity, unit, assumed, consumed: i };
}

function stripName(tokens: string[]): string {
  let words = [...tokens];
  while (words.length && (words[0] === 'de' || words[0] === 'del' || ARTICLES.has(words[0])))
    words.shift();
  while (words.length && TRAILING.has(words[words.length - 1])) words.pop();
  words = words.filter((w) => w !== 'unos' && w !== 'unas');
  return words.map(singularize).join(' ').trim();
}

/**
 * Parses a Spanish sentence into stock movements. Pure and conservative: when no action verb
 * is found, or nothing can be read, it returns `unknown` rather than guessing.
 */
export function parseText(input: string): ParseResult {
  const segments = splitSegments(input);
  const items: ParsedItem[] = [];
  const unrecognized: string[] = [];
  let action: ParsedAction | null = null;

  for (const segment of segments) {
    let tokens = segment.split(' ');
    if (tokens.some((w) => NOISE.has(w))) {
      unrecognized.push(segment);
      continue;
    }
    // Leading fillers and the verb: "he gastado", "me he comido", "quiero comprar".
    let seen = 0;
    while (tokens.length && seen < 6) {
      const w = tokens[0];
      if (VERB_ACTION.has(w)) {
        action = VERB_ACTION.get(w) as ParsedAction;
        tokens = tokens.slice(1);
        break;
      }
      if (FILLERS.has(w)) {
        tokens = tokens.slice(1);
        seen += 1;
        continue;
      }
      break;
    }
    if (tokens.length && VERB_ACTION.has(tokens[0])) {
      action = VERB_ACTION.get(tokens[0]) as ParsedAction;
      tokens = tokens.slice(1);
    }
    // "me comi", "me he comido": verb can come after filler words handled above.
    if (!action) {
      unrecognized.push(segment);
      continue;
    }
    const amount = readAmount(tokens);
    const rest = tokens.slice(amount.consumed);
    const name = stripName(rest);
    if (!name || NUMBER_RE.test(name)) {
      unrecognized.push(segment);
      continue;
    }
    items.push({
      action,
      name,
      quantity: amount.quantity,
      unit: amount.unit,
      quantityAssumed: amount.assumed,
      raw: segment,
    });
  }

  if (items.length === 0) return { status: 'unknown', items: [], unrecognized };
  return { status: unrecognized.length ? 'partial' : 'ok', items, unrecognized };
}
