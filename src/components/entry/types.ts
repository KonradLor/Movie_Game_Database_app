import type { GamePlatform, MediaStatus, MediaType, Visibility } from "@prisma/client";
import type { MediaTranslations } from "@/lib/locale";

// Esamas įrašas redagavimo formai (tik tai, ko jai reikia; datos - YYYY-MM-DD).
export interface EntryData {
  id: string;
  type: MediaType;
  source: "TMDB" | "IGDB" | null;
  title: string;
  description: string | null;
  translations: MediaTranslations;
  originalTitle: string | null;
  year: number | null;
  durationMin: number | null;
  posterUrl: string | null;
  status: MediaStatus;
  rating: number | null;
  opinion: string | null;
  watchCount: number;
  firstWatched: string;
  lastWatched: string;
  platform: GamePlatform | null;
  playedHours: number | null;
  beatenHours: number | null;
  platinum: boolean;
  tags: string;
  visibility: Visibility;
}

// Paieškoje pasirinktas kūrinys. details = null, kol kraunama likusi informacija.
export interface Picked {
  source: "tmdb" | "igdb";
  id: number;
  kind: "movie" | "tv" | null;
  title: string;
  year: number | null;
  poster: string | null;
  details: {
    durationMin: number | null;
    locales: string[];
    genres: string[];
    people: boolean;
    existingId: string | null;
  } | null;
}

export const TYPES: MediaType[] = ["MOVIE", "SERIES", "ANIME", "DOCUMENTARY", "GAME"];
