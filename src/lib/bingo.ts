export const BINGO_SIZES = [3, 4, 5, 6, 7] as const;

/** Extra points for each complete row, column or diagonal. The leaderboard view uses the same value. */
export const LINE_BONUS = 3;

/** Complete rows, columns and diagonals, given the positions (0-based, row by row) that are done. */
export function countLines(size: number, donePositions: number[]): number {
  const done = new Set(donePositions);
  const indexes = Array.from({ length: size }, (_, i) => i);
  let lines = 0;
  for (const i of indexes) {
    if (indexes.every((j) => done.has(i * size + j))) lines += 1;
    if (indexes.every((j) => done.has(j * size + i))) lines += 1;
  }
  if (indexes.every((i) => done.has(i * size + i))) lines += 1;
  if (indexes.every((i) => done.has(i * size + (size - 1 - i)))) lines += 1;
  return lines;
}

/** 1 point per completed activity plus the bonus for each complete line. */
export function cardScore(size: number, donePositions: number[]): number {
  return donePositions.length + LINE_BONUS * countLines(size, donePositions);
}

/** One activity per line; blank lines are ignored. */
export function parseActivities(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Returns the problem with a new bingo, or null when it can be created. */
export function validateBingoDraft(draft: {
  name: string;
  size: number;
  activities: string[];
}): string | null {
  const name = draft.name.trim();
  if (name.length === 0) return "Dê um nome ao bingo.";
  if (name.length > 80) return "O nome do bingo é demasiado longo (máximo 80 caracteres).";
  if (!BINGO_SIZES.some((s) => s === draft.size)) return "Escolha um tamanho de cartão válido.";
  const needed = draft.size * draft.size;
  if (draft.activities.length !== needed) {
    return `Um cartão ${draft.size}x${draft.size} precisa de exatamente ${needed} atividades (tem ${draft.activities.length}).`;
  }
  if (draft.activities.some((a) => a.length > 120)) {
    return "Cada atividade pode ter no máximo 120 caracteres.";
  }
  const unique = new Set(draft.activities.map((a) => a.toLowerCase()));
  if (unique.size !== draft.activities.length) return "Há atividades repetidas na lista.";
  return null;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
}
