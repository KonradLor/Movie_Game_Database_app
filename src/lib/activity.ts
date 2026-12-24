import type { MediaStatus, MediaType } from "@prisma/client";

// Veiklos sakinio raktas (follow.*): „Eglė įvertino X“, „Rūta įsidėjo X į norų sąrašą“...
export function verbKey(type: MediaType, status: MediaStatus, rating?: number | null): string {
  const isGame = type === "GAME";
  if (status === "PLAYING") return isGame ? "playingNow" : "watchingNow";
  if (status === "WATCHLIST") return isGame ? "wantsToPlay" : "wantsToWatch";
  if (rating) return "rated";
  return isGame ? "played" : "watched";
}

interface WorkRef {
  title: string;
  tmdbId?: number | null;
  igdbId?: number | null;
}
// Ar tai tas pats kūrinys (rūšis jau sutapo)? Kai abu turi to paties šaltinio id, sprendžia
// tik jis: „Dune“ (1984) ir „Dune“ (2021) yra du kūriniai. Kitaip lyginamas pavadinimas.
export function sameWork(a: WorkRef, b: WorkRef): boolean {
  if (a.tmdbId && b.tmdbId) return a.tmdbId === b.tmdbId;
  if (a.igdbId && b.igdbId) return a.igdbId === b.igdbId;
  return a.title.toLowerCase() === b.title.toLowerCase();
}

// Draugo kodas: „25“ arba nukopijuotas „#25“.
export function parseFriendCode(v: unknown): number | null {
  const m = typeof v === "string" ? /^#?\s*(\d{1,9})$/.exec(v.trim()) : null;
  return m ? Number(m[1]) : null;
}

// Paieškai: be diakritikos ir didžiųjų raidžių („zaislu“ randa „Žaislų“).
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
