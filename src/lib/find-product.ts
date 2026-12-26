import type { Product } from '../types/schema';

type Findable = Pick<Product, 'id' | 'name' | 'reference' | 'barcode' | 'brand' | 'category' | 'stock'> & Partial<Pick<Product, 'unit'>>;

/**
 * Different words for the same thing. A product with one of `names` in its name or type is also found by the others and by `also`.
 * `first` counts only as the first word: a "disque dur portable" is no laptop.
 */
const SAME_THING: Array<{ names: string[]; first?: string; also?: string }> = [
  { names: ['pc portable', 'ordinateur portable', 'laptop', 'notebook', 'macbook'], first: 'portable', also: 'portable' },
  { names: ['pc de bureau', 'ordinateur de bureau', 'unité centrale', 'desktop'], also: 'pc fixe' },
  { names: ['téléphone', 'smartphone', 'iphone', 'gsm'], also: 'portable mobile' },
  { names: ['écran', 'moniteur', 'télé', 'téléviseur', 'télévision', 'tv'] },
  { names: ['clé usb', 'flash', 'flashdisk', 'pendrive'] },
  { names: ['carte mémoire', 'carte sd', 'micro sd'] },
  { names: ['chargeur', 'adaptateur secteur'], also: 'charge' },
  { names: ['écouteur', 'casque', 'oreillette', 'airpods', 'kit piéton'] },
  { names: ['téléphone à touches'], also: 'petit bouton' },
  { names: ['sim'], also: 'puce' },
  { names: ['coque', 'pochette', 'étui', 'housse'], also: 'cover' },
  { names: ['protection écran', 'protecteur écran', 'verre trempé', 'film'], also: 'protège vitre glace anti casse' },
  { names: ['usb c', 'type c'] },
  { names: ['batterie externe', 'power bank'] },
  { names: ['disque dur', 'ssd', 'hdd'] },
  { names: ['ram', 'mémoire vive', 'barrette mémoire'] },
  { names: ['routeur', 'modem', 'box'], also: 'rooter' },
  { names: ['réseau', 'ethernet', 'rj45'], also: 'internet' },
  { names: ['souris', 'mouse'] },
  { names: ['imprimante', 'printer'] },
  { names: ['onduleur', 'ups'], also: 'ondulaire' },
  { names: ['encre', 'toner', 'cartouche'] },
  { names: ['multiprise', 'rallonge'] },
  { names: ['câble', 'cordon'] },
  { names: ['sacoche', 'cartable'], also: 'sac' },
];

/** Say nothing about the product: "câble de téléphone" is "câble téléphone". */
const SMALL_WORDS = new Set('a au avec d de des du en et l la le les pour un une and for of the with'.split(' '));

const UNITS: Record<string, string> = { gb: 'go', tb: 'to', mb: 'mo', inch: 'pouce', inches: 'pouce', pouces: 'pouce', '"': 'pouce' };
const NUMBER_WITH_UNIT = /(\d)\s*(go|gb|to|tb|mo|mb|g|pouces?|inch(?:es)?|"|mah|ml|cm|m|va|w)(?![a-z0-9])/g;

/** Lower case, without accents. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** References, barcodes and serial numbers, whatever their dashes and spaces. */
const codeOf = (text: string) => plain(text).replace(/[^\p{L}\p{N}]/gu, '');
/** "téléfone" and "téléphone" sound the same, and so does a plural. */
const soundOf = (word: string) => {
  const heard = word.replace(/ph/g, 'f');
  return heard.length > 3 ? heard.replace(/[sx]$/, '') : heard;
};

/** The words of a text, a number and its unit in one: "8/256 Go" is "8go" and "256go", "3 en 1" is "3" and "1". */
function allWordsOf(text: string): string[] {
  return plain(text)
    .replace(/(\d+)\s*\/\s*(?=\d+\s*(go|gb|to|tb)(?![a-z]))/g, '$1 $2 ')
    .replace(/(\d)\s*en\s*(?=\d)/g, '$1 ')
    .replace(NUMBER_WITH_UNIT, (_, digit: string, unit: string) => `${digit}${UNITS[unit] ?? unit} `)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(soundOf);
}

function wordsOf(text: string): string[] {
  const all = allWordsOf(text);
  const useful = all.filter((word) => !SMALL_WORDS.has(word));
  return useful.length > 0 ? useful : all;
}

/** Two words written as one: "usbc" for "USB-C", "wifi" for "Wi-Fi". */
const joined = (words: string[]) => words.slice(1).map((word, i) => words[i] + word);
/** Every word has a space on both sides, so " cab" finds the start of a word and " cable " a whole one. */
const spaced = (words: string[]) => ` ${words.join(' ')} `;

const GROUPS = SAME_THING.map(({ names, first, also = '' }) => {
  const phrases = names.map(wordsOf);
  return {
    phrases: phrases.map(spaced),
    first: [...phrases, ...(first ? [wordsOf(first)] : [])].map(spaced),
    words: [...phrases.flat(), ...phrases.flatMap(joined), ...wordsOf(also)],
  };
});

/** Words people use for what shops sell: spelled right, even when this shop has no such product. */
const REAL_WORDS = new Set(GROUPS.flatMap(({ words }) => words));

interface Entry<T> {
  product: T;
  /** Its first word, alone and with the second. */
  start: string;
  /** Other words for what the name starts with. */
  startToo: string;
  name: string;
  nameToo: string;
  type: string;
  /** Its reference and serial numbers. */
  codes: string;
  barcode: string;
}

function entryOf<T extends Findable>(product: T, serials: string[]): Entry<T> {
  const words = wordsOf(product.name);
  const units = words.flatMap((word) => /^\d+([a-z]+)$/.exec(word)?.[1] ?? []);
  const name = spaced(words);
  const type = wordsOf(`${product.brand ?? ''} ${product.category ?? ''} ${product.unit ?? ''}`);
  const starting = GROUPS.filter(({ first }) => first.some((phrase) => name.startsWith(phrase)));
  const groups = GROUPS.filter((group) => starting.includes(group) || group.phrases.some((phrase) => name.includes(phrase)));
  const typeGroups = GROUPS.filter(({ phrases }) => phrases.some((phrase) => spaced(type).includes(phrase)));
  return {
    product,
    start: spaced([words[0] ?? '', ...joined(words.slice(0, 2))]),
    startToo: spaced(starting.flatMap((group) => group.words)),
    // With its small words: "clavier e" is on the way to "clavier et souris".
    name: spaced([...allWordsOf(product.name), ...units, ...joined(words)]),
    nameToo: spaced(groups.flatMap((group) => group.words)),
    type: spaced([...type, ...joined(type), ...typeGroups.flatMap((group) => group.words)]),
    codes: spaced([product.reference, ...serials].map(codeOf)),
    barcode: spaced([codeOf(product.barcode ?? '')]),
  };
}

/** True when one wrong, missing, extra or swapped letter separates what was typed from the start of a word. */
function oneSlip(typed: string, word: string): boolean {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  return (
    word.startsWith(typed.slice(i + 1), i + 1) ||
    word.startsWith(typed.slice(i), i + 1) ||
    word.startsWith(typed.slice(i + 1), i) ||
    (typed[i] === word[i + 1] && typed[i + 1] === word[i] && word.startsWith(typed.slice(i + 2), i + 2))
  );
}

/** What to look for, for one typed word: any of these. */
type Needles = string[];

/** The lower, the better; null when a word is not there. */
function rank<T>(entry: Entry<T>, words: Needles[]): number | null {
  let start = 2;
  let far = 0;
  let unfinished = 0;
  for (const needles of words) {
    const isIn = (text: string) => needles.some((needle) => text.includes(needle));
    const place = [entry.name, entry.nameToo, entry.type].findIndex(isIn);
    if (place < 0) return null;
    far += place;
    if (!needles.some((needle) => [entry.name, entry.nameToo, entry.type][place].includes(`${needle} `))) unfinished++;
    if (isIn(entry.start)) start = 0;
    else if (start > 1 && isIn(entry.startToo)) start = 1;
  }
  return start * 10_000 + far * 100 + unfinished;
}

/** While "téléphone" is being typed, "télép" is not yet "télef". */
const beginnings = (word: string): Needles => (word.length > 1 && word.endsWith('p') ? [` ${word}`, ` ${word.slice(0, -1)}f`] : [` ${word}`]);

export interface FinderOptions {
  /** How many were sold lately, by product id: the best sellers come first. */
  sold?: Map<string, number>;
  /** The serial numbers in stock, by product id. */
  numbers?: Map<string, string[]>;
}

/** Fewer figures only count at the end of a barcode: "0031" is somewhere in too many of them. */
const BARCODE_PART = 6;

export interface ProductFinder<T> {
  (typed: string): T[];
  /** When nothing has all the words: what has most of them, which is only a guess. */
  near: (typed: string) => T[];
}

/**
 * Finds products the way people ask for them. Built once per list, so typing stays fast with thousands of products.
 * An exact code gives that product alone. Otherwise: names that start with what was typed, then the other names, then brand and type;
 * in stock before sold out, best sellers first. An empty search gives everything in that order.
 */
export function productFinder<T extends Findable>(products: T[], { sold, numbers }: FinderOptions = {}): ProductFinder<T> {
  const soldOf = (product: T) => sold?.get(product.id) ?? 0;
  const entries = [...products]
    .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || soldOf(b) - soldOf(a))
    .map((product) => entryOf(product, numbers?.get(product.id) ?? []));
  // Only needed after a typing mistake.
  let known: string[] | undefined;
  const slips = (word: string): Needles => {
    if (!/^\p{L}{4,}$/u.test(word) || REAL_WORDS.has(word)) return [];
    known ??= [...new Set(entries.flatMap((entry) => `${entry.name}${entry.nameToo}${entry.type}`.split(' ')))].filter((w) => w.length > 2);
    const meant: string[] = [];
    // "chargeur" also finds "chargeur25w": the longer ones would only make the search slow.
    for (const other of known.filter((w) => oneSlip(word, w)).sort()) if (!meant.some((shorter) => other.startsWith(shorter))) meant.push(other);
    return meant.map((other) => ` ${other}`);
  };

  const all = (typed: string): T[] => {
    const words = wordsOf(typed);
    if (words.length === 0) return entries.map(({ product }) => product);
    const code = codeOf(typed);
    const isCode = /\d/.test(code);
    if (isCode) {
      const exact = entries.filter(({ codes, barcode }) => codes.includes(` ${code} `) || barcode === ` ${code} `);
      if (exact.length > 0) return exact.map(({ product }) => product);
    }

    const search = (needles: Needles[], codePart: string | null) => {
      const found: Array<{ product: T; rank: number }> = [];
      for (const entry of entries) {
        const place = rank(entry, needles) ?? (codePart && (entry.codes.includes(codePart) || (code.length >= BARCODE_PART ? entry.barcode.includes(codePart) : entry.barcode.endsWith(`${code} `))) ? 90_000 : null);
        if (place !== null) found.push({ product: entry.product, rank: place });
      }
      return found.sort((a, b) => a.rank - b.rank).map(({ product }) => product);
    };
    // Each try is looser than the one before, and only made when that one found nothing.
    const starts = search(words.map(beginnings), code.length > 2 ? ` ${code}` : null);
    if (starts.length > 0) return starts;
    const inside = search(
      words.map((word) => (word.length > 2 ? [word] : beginnings(word))),
      isCode && code.length > 3 ? code : null,
    );
    if (inside.length > 0) return inside;
    return search(
      words.map((word) => [...beginnings(word), ...slips(word)]),
      null,
    );
  };

  const near = (typed: string): T[] => {
    const words = wordsOf(typed).filter((word) => word.length > 1);
    if (words.length < 2) return [];
    const needles = words.map((word) => [...beginnings(word), ...slips(word)]);
    const scored = entries.flatMap((entry) => {
      const has = needles.map((needle) => rank(entry, [needle]));
      const count = has.filter((place) => place !== null).length;
      // In French the thing comes first: "câble iphone" is a cable.
      const first = has.findIndex((place) => place !== null);
      return count > 0 ? [{ product: entry.product, order: first * 100 - count * 10, place: has[first] ?? 0 }] : [];
    });
    const best = Math.min(...scored.map(({ order }) => order));
    return scored.filter(({ order }) => order === best).sort((a, b) => a.place - b.place).map(({ product }) => product);
  };
  return Object.assign(all, { near });
}

/** Cuts a name in pieces, to show the letters that were typed in bold. */
export function typedParts(name: string, typed: string): Array<{ text: string; typed: boolean }> {
  const bold = new Set<number>();
  const asked = plain(typed).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(soundOf);
  for (const { index: from } of name.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    for (const word of asked) {
      // Letter by letter, over the spaces and dashes: "64go" is "64 Go".
      let end = from + 1;
      while (end < name.length && codeOf(name.slice(from, end)).replace(/ph/g, 'f') !== word) end++;
      if (codeOf(name.slice(from, end)).replace(/ph/g, 'f') !== word) continue;
      if (/^[sx](?![\p{L}\p{N}])/iu.test(name.slice(end)) && word.length > 3) end++;
      for (let i = from; i < end; i++) bold.add(i);
    }
  }
  const parts: Array<{ text: string; typed: boolean }> = [];
  for (let i = 0; i < name.length; i++) {
    const last = parts[parts.length - 1];
    if (last?.typed === bold.has(i)) last.text += name[i];
    else parts.push({ text: name[i], typed: bold.has(i) });
  }
  return parts;
}

/** The types of the shop's products, in alphabetical order. */
export const typesOf = (products: Array<Pick<Product, 'category'>>): string[] =>
  [...new Set(products.flatMap(({ category }) => category || []))].sort((a, b) => a.localeCompare(b));

/** What sells the most often, completed with other products in stock when the shop has just opened. */
export const bestSellers = <T extends Pick<Product, 'id' | 'stock'>>(products: T[], sold: Map<string, number>, count = 6): T[] =>
  products
    .filter(({ stock }) => stock > 0)
    .sort((a, b) => (sold.get(b.id) ?? 0) - (sold.get(a.id) ?? 0))
    .slice(0, count);

/** The very piece meant by a serial number, or by a part of it that only one piece in stock has. */
export function pieceOf(numbers: Map<string, string[]> | undefined, typed: string): { productId: string; serial: string } | undefined {
  const code = codeOf(typed);
  // Long figures come from a barcode reader, which always reads the whole number.
  const part = code.length >= 4 && /\d/.test(code) && !/^\d{6,}$/.test(code);
  const near: Array<{ productId: string; serial: string }> = [];
  for (const [productId, serials] of numbers ?? []) {
    for (const serial of serials) {
      if (codeOf(serial) === code) return { productId, serial };
      if (part && codeOf(serial).includes(code)) near.push({ productId, serial });
    }
  }
  return near.length === 1 ? near[0] : undefined;
}
