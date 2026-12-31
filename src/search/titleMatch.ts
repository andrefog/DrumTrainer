/** Title or artist search: a prefix, or a whole word equal to the query. */

const WORD = /[\p{L}\p{N}]+/gu;

export function foldTitle(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * 0 when the text starts with the query, at any length.
 * 1 when some whole word equals the query (from 2 characters).
 * A word prefix such as "to" inside "Together" does not match.
 */
export function matchRank(query: string, title: string): 0 | 1 | null {
  const needle = foldTitle(query).trim();
  if (!needle) return null;
  const text = foldTitle(title).trim();
  if (text.startsWith(needle)) return 0;
  if ([...needle].length < 2) return null;
  const words = text.match(WORD) ?? [];
  return words.some((word) => word === needle) ? 1 : null;
}

/**
 * 0 exact or prefix title, 1 artist prefix or whole-word artist,
 * 2 whole-word title. Charter is never consulted.
 */
export function matchSongRank(query: string, title: string, artist: string): 0 | 1 | 2 | null {
  const titleRank = matchRank(query, title);
  if (titleRank === 0) return 0;
  if (matchRank(query, artist) != null) return 1;
  if (titleRank === 1) return 2;
  return null;
}

export function rankTitles<T extends { title: string }>(query: string, items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, rank: matchRank(query, item.title) }))
    .filter((row): row is { item: T; rank: 0 | 1 } => row.rank != null)
    .sort((a, b) => a.rank - b.rank || a.item.title.localeCompare(b.item.title, "pt-BR"))
    .map((row) => row.item);
}

export function rankSongs<T extends { title: string; artist: string }>(query: string, items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index, rank: matchSongRank(query, item.title, item.artist) }))
    .filter((row): row is { item: T; index: number; rank: 0 | 1 | 2 } => row.rank != null)
    .sort(
      (a, b) =>
        a.rank - b.rank
        || a.item.title.localeCompare(b.item.title, "pt-BR")
        || a.item.artist.localeCompare(b.item.artist, "pt-BR")
        || a.index - b.index,
    )
    .map((row) => row.item);
}
