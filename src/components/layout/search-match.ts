const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * Whether each word typed begins a word of these texts, in any order. Accents and capitals don't
 * matter, and a phone number can be typed without its spaces.
 */
export function matches(typed: string, ...texts: Array<string | null | undefined>): boolean {
  const found = words(texts.filter(Boolean).join(' '));
  const packed = found.join('');
  const wanted = words(typed);
  return (
    wanted.length > 0 &&
    wanted.every((word) => found.some((part) => part.startsWith(word)) || (/^\d{4,}$/.test(word) && packed.includes(word)))
  );
}
