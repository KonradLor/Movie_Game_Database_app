// Plakatų adresai (NFR-05): DB saugomas TMDB w500, o ekrane plytelė ~170 px pločio,
// todėl siunčiam w342 (apie 2x rodomo dydžio). Senų įrašų DB keisti nereikia.

export function posterSrc(url: string | null | undefined, size = "w342"): string | null {
  if (!url) return null;
  return url.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+/, `$1${size}`);
}

// Įkeltas plakatas: naršyklė jį sumažina iki ~342 px pločio ir atsiunčia kaip data URI.
// Laikomas MediaItem.localPoster, atiduodamas per /api/media/[id]/poster (su matomumo patikra).
export const POSTER_MAX_CHARS = 400_000; // ~300 KB paveikslėlis
const DATA_URI = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export function isPosterUpload(v: string): boolean {
  return v.length <= POSTER_MAX_CHARS && DATA_URI.test(v);
}

export function localPosterPath(id: string): string {
  return `/api/media/${id}/poster?v=${Date.now()}`;
}

// Įkeltas plakatas pasiekiamas tik tiems, kas mato patį įrašą; kitiems adresas nenaudingas.
export function publicPoster(url: string | null): string | null {
  return url?.startsWith("/api/media/") ? null : url;
}

// Leidžiamas tik https adresas arba šio paties įrašo įkeltas plakatas.
export function isPosterUrl(v: string, id?: string): boolean {
  if (id && v.startsWith(`/api/media/${id}/poster`)) return true;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
}
