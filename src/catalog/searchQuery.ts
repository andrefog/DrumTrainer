import { queryWords } from "../search/titleMatch";
import { likeContains } from "./validate";

/** One LIKE needle per query word so artist and title can match in either order. */
export function catalogSearchNeedles(query: string): string[] {
  const words = queryWords(query);
  if (words.length > 0) return words;
  const fallback = query.trim().toLowerCase();
  return fallback ? [fallback] : [];
}

export function catalogSearchLikePatterns(query: string): string[] {
  return catalogSearchNeedles(query).map((needle) => likeContains(needle));
}

export function catalogRowMatchesNeedles(title: string, artist: string, needles: readonly string[]): boolean {
  if (needles.length === 0) return false;
  const hayTitle = title.toLowerCase();
  const hayArtist = artist.toLowerCase();
  return needles.every((needle) => hayTitle.includes(needle) || hayArtist.includes(needle));
}
