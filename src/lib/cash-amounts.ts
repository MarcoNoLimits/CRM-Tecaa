/** Bank notes, the largest first. A currency that is not here gets no suggestion. */
const NOTES: Record<string, number[]> = {
  XOF: [10000, 5000, 2000, 1000, 500],
  AOA: [5000, 2000, 1000, 500, 200],
  EUR: [100, 50, 20, 10, 5],
  USD: [100, 50, 20, 10, 5, 1],
};

/** The smallest note used to make this amount with as few notes as possible. */
function smallestNote(amount: number, notes: number[]) {
  let left = amount;
  let last = 0;
  for (const note of notes) {
    if (left < note) continue;
    left %= note;
    last = note;
  }
  return last;
}

/** What a customer would hand over in notes when they don't have the exact amount: at most four, the lowest first. */
export function cashAmounts(total: number, currency = 'XOF'): number[] {
  const notes = NOTES[currency] ?? [];
  if (!(total > 0)) return [];
  const rounded = notes.map((note) => Math.ceil(total / note) * note);
  return (
    [...new Set(rounded)]
      // Nobody adds a note when the others are already enough: 18 000 for 17 000.
      .filter((amount) => amount > total && amount - smallestNote(amount, notes) < total)
      .sort((a, b) => a - b)
      .slice(0, 4)
  );
}
