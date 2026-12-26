export interface Choice {
  code: string;
  /** The name shown, then any other name it can be found by. */
  names: string[];
}

const fold = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/** Choices that match what was typed, ignoring accents: the code first, then names that start with it, then names that contain it. */
export function search<T extends Choice>(choices: T[], query: string): T[] {
  const wanted = fold(query);
  if (!wanted) return choices;
  const rank = ({ code, names }: Choice): number => {
    const folded = names.map(fold);
    if (fold(code) === wanted) return 0;
    if (folded.some((name) => name.startsWith(wanted))) return 1;
    return folded.some((name) => name.includes(wanted)) ? 2 : 3;
  };
  return choices
    .map((choice) => ({ choice, score: rank(choice) }))
    .filter(({ score }) => score < 3)
    .sort((a, b) => a.score - b.score)
    .map(({ choice }) => choice);
}
