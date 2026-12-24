-- Trecias matomumo lygis „Visiems“ (LD4 FR-05). Tik prideda: esami PUBLIC irasai
-- lieka „Draugams“ ir lankytojams netampa matomi.
ALTER TYPE "Visibility" ADD VALUE IF NOT EXISTS 'EVERYONE';

-- Kuriam TMDB katalogui (movie / tv) priklauso tmdbId. NULL senuose irasuose:
-- programa nustato pati pirmo atnaujinimo metu (zr. src/lib/media-cache.ts).
ALTER TABLE "MediaItem" ADD COLUMN IF NOT EXISTS "tmdbKind" TEXT;
