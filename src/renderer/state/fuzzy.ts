// 🔍 Fuzzy matching for the command palette and quick open.
//
// 💡 A query matches when its characters appear in the text in order
// (a subsequence). Matches are scored so that consecutive runs,
// matches at the start of the text and matches right after a
// separator rank higher, and shorter texts win ties.

const SEPARATORS = new Set(["/", "-", "_", ".", " ", "\\"]);

export function fuzzyScore(query: string, text: string): number | null {
  if (query === "") return 0;
  const needle = query.toLowerCase();
  const haystack = text.toLowerCase();
  let score = 0;
  let queryIndex = 0;
  let previousMatchIndex = -2;
  let consecutive = 0;
  for (
    let textIndex = 0;
    textIndex < haystack.length && queryIndex < needle.length;
    textIndex += 1
  ) {
    if (haystack[textIndex] === needle[queryIndex]) {
      score += 10;
      if (textIndex === previousMatchIndex + 1) {
        consecutive += 1;
        score += consecutive * 5;
      } else {
        consecutive = 0;
      }
      if (textIndex === 0 || SEPARATORS.has(haystack[textIndex - 1])) {
        score += 8;
      }
      previousMatchIndex = textIndex;
      queryIndex += 1;
    } else {
      score -= 1;
    }
  }
  if (queryIndex < needle.length) return null;
  return score - text.length * 0.1;
}

export function fuzzyFilter<T>(
  query: string,
  items: readonly T[],
  getText: (item: T) => string,
): T[] {
  if (query === "") return [...items];
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((item, index) => {
    const score = fuzzyScore(query, getText(item));
    if (score !== null) scored.push({ item, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}
