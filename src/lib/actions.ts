"use server";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { Prisma } from "@prisma/client";
import type { GamePlatform, MediaStatus, MediaType } from "@prisma/client";
import { redirect } from "@/i18n/navigation";
import { db } from "./db";
import { getCurrentUser } from "./current-user";
import { encryptSecret } from "./secret-box";
import { resolveTmdb, resolveTwitch } from "./api-keys";
import {
  ADULT_BLOCKED,
  NEED_KEYS,
  NO_SOURCE,
  importFromIgdb,
  importFromTmdb,
  refreshFromSource,
  type PersonalFields,
} from "./media-cache";
import { cachePersonWorks } from "./people-cache";
import { canonicalTag } from "./genres";
import { isPosterUpload, isPosterUrl, localPosterPath } from "./poster";
import { DEFAULT_VISIBILITY, parseVisibility } from "./visibility";
import { APP_LOCALES, tmdbLang, toAppLocale, type MediaTranslations } from "./locale";

const MEDIA_TYPES: readonly MediaType[] = ["MOVIE", "SERIES", "ANIME", "DOCUMENTARY", "GAME"];
const STATUSES: readonly MediaStatus[] = ["WATCHED", "PLAYING", "WATCHLIST"];
const PLATFORMS: readonly GamePlatform[] = [
  "PC", "STEAM", "PLAYSTATION", "XBOX", "NINTENDO_SWITCH", "MOBILE", "OTHER",
];

// Formos atsakymas: klaidos raktas (messages: formError.*). Sėkmės atveju - redirect.
export interface EntryState {
  error?: "login" | "title" | "poster" | "exists" | "needKeys" | "adult" | "source" | "notFound";
  id?: string; // jau esančio įrašo id (error = "exists")
}

// Trumpų veiksmų (atnaujinti iš šaltinio) atsakymas.
export interface ActionState {
  ok?: boolean;
  error?: "needKeys" | "noSource" | "adult" | "source";
}

// Bet kuris PRISIJUNGES vartotojas gali tvarkyti SAVO dienorasti.
async function ensureUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Reikia prisijungti");
  return user;
}

// Patvirtina, kad irasas priklauso DABARTINIAM vartotojui (kitaip - klaida).
async function ensureOwned(id: string | null, userId: string) {
  if (!id) throw new Error("Truksta id");
  const owned = await db.mediaItem.findFirst({ where: { id, userId } });
  if (!owned) throw new Error("Irasas nerastas arba ne jusu");
  return owned;
}

// Peradresavimas išlaikant vartotojo kalbą (/lt/..., /de/...).
async function go(href: string): Promise<never> {
  revalidatePath("/", "layout");
  return redirect({ href, locale: await getLocale() });
}

// --- Pagalbiniai FormData parseriai ---
function str(fd: FormData, key: string, max = 20_000): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t.slice(0, max);
}
function num(fd: FormData, key: string, min: number, max: number): number | null {
  const v = str(fd, key);
  if (v === null) return null;
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
}
function int(fd: FormData, key: string, min: number, max: number): number | null {
  const n = num(fd, key, min, max);
  return n === null ? null : Math.trunc(n);
}
function date(fd: FormData, key: string): Date | null {
  const v = str(fd, key);
  if (v === null || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
function oneOf<T extends string>(fd: FormData, key: string, allowed: readonly T[]): T | null {
  const v = str(fd, key);
  return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : null;
}

const isUniqueError = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

function sourceError(e: unknown): "adult" | "needKeys" | "noSource" | "source" {
  const m = e instanceof Error ? e.message : "";
  if (m === ADULT_BLOCKED) return "adult";
  if (m === NEED_KEYS) return "needKeys";
  if (m === NO_SOURCE) return "noSource";
  console.error("[actions] šaltinio klaida:", m);
  return "source";
}

// Kartai: „noriu žiūrėti“ dar 0, o pažiūrėtas įrašas bent 1.
function countFor(status: MediaStatus, given: number | null): number {
  if (status === "WATCHED") return Math.max(1, given ?? 1);
  return given ?? 0;
}

// 2 ir 3 žingsnio laukai (įspūdžiai ir matomumas) - tie patys pridedant ir redaguojant.
function personalFields(fd: FormData, type: MediaType) {
  const isGame = type === "GAME";
  const status = oneOf(fd, "status", STATUSES) ?? "WATCHED";
  return {
    status,
    rating: int(fd, "rating", 1, 5),
    opinion: str(fd, "opinion"),
    watchCount: countFor(status, int(fd, "watchCount", 0, 100_000)),
    // Žaidimams datos formoje nerodomos: undefined = palikti, kaip yra.
    firstWatched: isGame ? undefined : date(fd, "firstWatched"),
    lastWatched: isGame ? undefined : date(fd, "lastWatched"),
    platform: isGame ? oneOf(fd, "platform", PLATFORMS) : null,
    playedHours: isGame ? num(fd, "playedHours", 0, 100_000) : null,
    beatenHours: isGame ? num(fd, "beatenHours", 0, 100_000) : null,
    platinum: isGame && fd.get("platinum") !== null,
  };
}

function parseTags(csv: string | null): string[] {
  return [
    ...new Set((csv ?? "").split(",").map((t) => canonicalTag(t).slice(0, 60)).filter(Boolean)),
  ];
}

async function addTags(mediaId: string, names: string[]) {
  for (const name of names) {
    const tag = await db.tag.upsert({ where: { name }, update: {}, create: { name } });
    await db.tagOnMedia.upsert({
      where: { mediaId_tagId: { mediaId, tagId: tag.id } },
      update: {},
      create: { mediaId, tagId: tag.id },
    });
  }
}

// Pavadinimai ir aprašai trimis kalbomis (FR-06): title_lt, description_lt ir t. t.
function readTranslations(fd: FormData): MediaTranslations {
  const out: MediaTranslations = {};
  for (const loc of APP_LOCALES) {
    const title = str(fd, `title_${loc}`, 500);
    const description = str(fd, `description_${loc}`);
    if (title || description) {
      out[loc] = { ...(title ? { title } : {}), ...(description ? { description } : {}) };
    }
  }
  return out;
}

// Bazinis tekstas (stulpeliai title / description) = atsarginis, kai kalbos versijos nėra.
function baseText(tr: MediaTranslations, locale: string, field: "title" | "description") {
  const order = ["en", toAppLocale(locale), ...APP_LOCALES] as const;
  for (const l of order) if (tr[l]?.[field]) return tr[l]![field]!;
  return null;
}

// Plakato laukas: https adresas, įkeltas paveikslėlis (data URI) arba tuščia.
// Nepakeista sena reikšmė priimama visada: anksčiau tiko ir http adresai.
function readPoster(fd: FormData, old?: { id: string; posterUrl: string | null }): { bad: boolean; url: string | null; upload: string | null } {
  const raw = fd.get("posterUrl");
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v) return { bad: false, url: null, upload: null };
  if (v.startsWith("data:")) {
    return isPosterUpload(v)
      ? { bad: false, url: null, upload: v }
      : { bad: true, url: null, upload: null };
  }
  return { bad: v !== old?.posterUrl && !isPosterUrl(v, old?.id), url: v, upload: null };
}

// ----------------------------------------------------------------------
// Naujas įrašas: iš TMDB / IGDB arba rankinis. Niekas neišsaugoma, kol
// nepaspausta „Išsaugoti įrašą“ (LD4 E-4).
// ----------------------------------------------------------------------
export async function createEntryAction(_prev: EntryState, fd: FormData): Promise<EntryState> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };

  const type = oneOf(fd, "type", MEDIA_TYPES) ?? "MOVIE";
  const personal = {
    ...personalFields(fd, type),
    visibility: parseVisibility(fd.get("visibility"), DEFAULT_VISIBILITY),
    activityAt: new Date(), // naujas irasas = veikla (sekimo srautui)
  } satisfies PersonalFields;
  const tags = parseTags(str(fd, "tags"));
  const source = str(fd, "source");

  let id: string;
  if (source === "tmdb" || source === "igdb") {
    const sourceId = int(fd, "sourceId", 1, 2_000_000_000);
    if (!sourceId) return { error: "source" };
    const existing = await db.mediaItem.findFirst({
      where: { userId: user.id, type, ...(source === "tmdb" ? { tmdbId: sourceId } : { igdbId: sourceId }) },
      select: { id: true },
    });
    if (existing) return { error: "exists", id: existing.id };
    try {
      if (source === "tmdb") {
        const tmdb = resolveTmdb(user);
        if (!tmdb.canSearch) return { error: "needKeys" };
        id = await importFromTmdb({
          userId: user.id,
          type,
          tmdbType: str(fd, "tmdbKind") === "tv" ? "tv" : "movie",
          tmdbId: sourceId,
          readToken: tmdb.readToken ?? undefined,
          allowAdult: user.allowAdult,
          personal,
        });
      } else {
        const tw = resolveTwitch(user);
        if (!tw.canSearch || !tw.clientId || !tw.clientSecret) return { error: "needKeys" };
        id = await importFromIgdb({
          userId: user.id,
          igdbId: sourceId,
          creds: { clientId: tw.clientId, clientSecret: tw.clientSecret },
          allowAdult: user.allowAdult,
          personal,
        });
      }
    } catch (e) {
      if (isUniqueError(e)) return { error: "exists" };
      const err = sourceError(e);
      return { error: err === "noSource" ? "source" : err };
    }
    await addTags(id, tags);
  } else {
    const title = str(fd, "title", 500);
    if (!title) return { error: "title" };
    const poster = readPoster(fd);
    if (poster.bad) return { error: "poster" };
    const description = str(fd, "description");
    const locale = toAppLocale(await getLocale());
    const media = await db.mediaItem.create({
      data: {
        ...personal,
        userId: user.id,
        type,
        title,
        description,
        translations: { [locale]: { title, ...(description ? { description } : {}) } },
        year: int(fd, "year", 1800, 2200),
        durationMin: type === "GAME" ? null : int(fd, "durationMin", 1, 100_000),
        posterUrl: poster.url,
        localPoster: poster.upload,
        source: "MANUAL",
      },
    });
    id = media.id;
    if (poster.upload) {
      await db.mediaItem.update({ where: { id }, data: { posterUrl: localPosterPath(id) } });
    }
    await addTags(id, tags);
  }

  return go(`/media/${id}`);
}

// ----------------------------------------------------------------------
// Redagavimas (tik savo iraso)
// ----------------------------------------------------------------------
export async function updateEntryAction(_prev: EntryState, fd: FormData): Promise<EntryState> {
  const user = await getCurrentUser();
  if (!user) return { error: "login" };
  const id = str(fd, "id");
  const existing = id && (await db.mediaItem.findFirst({ where: { id, userId: user.id } }));
  if (!existing) return { error: "notFound" };

  // Šaltinio įrašo rūšis keičiama tik savo pusėje: IGDB lieka žaidimu, TMDB juo netampa.
  let type = oneOf(fd, "type", MEDIA_TYPES) ?? existing.type;
  if ((existing.igdbId && type !== "GAME") || (existing.tmdbId && type === "GAME")) type = existing.type;

  const locale = await getLocale();
  const translations = readTranslations(fd);
  const title = baseText(translations, locale, "title");
  if (!title) return { error: "title" };
  const poster = readPoster(fd, existing);
  if (poster.bad) return { error: "poster" };

  const personal = personalFields(fd, type);
  // Perejimas i WATCHED ar PLAYING per redagavimo forma (ne mygtuka) = veikla,
  // kad ir sitas kelias issoktu i sekimo srauto virsu (suderinta su markWatched).
  const becameActive = personal.status !== "WATCHLIST" && existing.status !== personal.status;

  try {
    await db.mediaItem.update({
      where: { id: existing.id },
      data: {
        ...personal,
        type,
        title,
        description: baseText(translations, locale, "description"),
        translations: translations as Prisma.InputJsonValue,
        originalTitle: str(fd, "originalTitle", 500),
        year: int(fd, "year", 1800, 2200),
        // Žaidimo trukmė formoje nerodoma - nekeičiam.
        durationMin: type === "GAME" ? undefined : int(fd, "durationMin", 1, 100_000),
        visibility: parseVisibility(fd.get("visibility"), existing.visibility),
        posterUrl: poster.upload ? localPosterPath(existing.id) : poster.url,
        // Įkeltas paveikslėlis: naujas -> įrašom; liko savo -> neliečiam; kitas adresas -> trinam.
        localPoster:
          poster.upload ?? (poster.url?.startsWith("/api/media/") ? undefined : null),
        ...(becameActive ? { activityAt: new Date() } : {}),
      },
    });
  } catch (e) {
    if (isUniqueError(e)) return { error: "exists" };
    throw e;
  }

  await db.tagOnMedia.deleteMany({ where: { mediaId: existing.id } });
  await addTags(existing.id, parseTags(str(fd, "tags")));
  return go(`/media/${existing.id}`);
}

// Matomumo keitimas tiesiai iš įrašo puslapio („Keisti“).
export async function setVisibilityAction(fd: FormData) {
  const user = await ensureUser();
  const media = await ensureOwned(str(fd, "id"), user.id);
  await db.mediaItem.update({
    where: { id: media.id },
    data: { visibility: parseVisibility(fd.get("visibility"), media.visibility) },
  });
  revalidatePath("/", "layout");
}

// ----------------------------------------------------------------------
// Trynimas (tik savo iraso)
// ----------------------------------------------------------------------
export async function deleteMedia(fd: FormData) {
  const user = await ensureUser();
  const media = await ensureOwned(str(fd, "id"), user.id);
  await db.mediaItem.delete({ where: { id: media.id } });
  await go("/");
}

// Greitas pridejimas is asmens filmografijos: i „Noriu žiūrėti“, nes zmogus tik ka
// atrado kurini, o ne ji paziurejo.
export async function importTmdbAction(fd: FormData) {
  const user = await ensureUser();
  const type = oneOf(fd, "type", MEDIA_TYPES);
  const tmdbId = int(fd, "tmdbId", 1, 2_000_000_000);
  if (!type || type === "GAME" || !tmdbId) throw new Error("Truksta duomenu");

  const tmdb = resolveTmdb(user);
  if (!tmdb.canSearch) return go("/nustatymai?skirtukas=integracijos");
  const id = await importFromTmdb({
    userId: user.id,
    type,
    tmdbType: str(fd, "tmdbType") === "tv" ? "tv" : "movie",
    tmdbId,
    readToken: tmdb.readToken ?? undefined,
    allowAdult: user.allowAdult,
    personal: { status: "WATCHLIST", watchCount: 0, visibility: DEFAULT_VISIBILITY },
  });
  await go(`/media/${id}`);
}

// ----------------------------------------------------------------------
// Atnaujinimas iš šaltinio
// ----------------------------------------------------------------------
// Vienas įrašas. Asmeninė informacija (įvertinimas, mintys, datos) neliečiama.
export async function refreshMediaAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await ensureUser();
  const media = await ensureOwned(str(fd, "id"), user.id);
  try {
    await refreshFromSource(media, user);
  } catch (e) {
    return { error: sourceError(e) };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

// Masinis atnaujinimas vyksta po vieną įrašą (nustatymuose rodoma eiga), todėl
// didelė biblioteka neužstringa vienoje ilgoje užklausoje.
export async function refreshOneAction(id: string): Promise<boolean> {
  const user = await ensureUser();
  const media = await ensureOwned(id, user.id);
  try {
    await refreshFromSource(media, user);
    return true;
  } catch (e) {
    sourceError(e);
    return false;
  }
}

export async function refreshDoneAction() {
  await ensureUser();
  revalidatePath("/", "layout");
}

// ----------------------------------------------------------------------
// Būsenos mygtukai
// ----------------------------------------------------------------------
export async function markWatchedAction(fd: FormData) {
  const user = await ensureUser();
  const media = await ensureOwned(str(fd, "id"), user.id);

  const now = new Date();
  await db.mediaItem.update({
    where: { id: media.id },
    data: {
      status: "WATCHED",
      // Uzbaigimu skaicius NIEKADA nemazeja (kad pakartojimo ciklas
      // WATCHED -> PLAYING -> "Baigiau" ar rankiniu budu ivestas watchCount
      // neprarastu duomenu). Jei jau buvo uzbaigta anksciau (buvo WATCHED arba
      // turi firstWatched) - pakartojimas, didinam; kitaip - pirmas uzbaigimas,
      // bent 1 (nesumazinam esamo).
      watchCount:
        media.status === "WATCHED" || media.firstWatched != null
          ? media.watchCount + 1
          : Math.max(media.watchCount, 1),
      firstWatched: media.firstWatched ?? now,
      lastWatched: now,
      activityAt: now, // pazymejo ziureta = veikla (issoka i sekimo srauto virsu)
    },
  });
  await db.watchLog.create({ data: { mediaId: media.id, watchedAt: now } });
  await go(`/media/${media.id}`);
}

// Pradeti "dabar zaisti/ziureti": iraso busena PLAYING, activityAt pakeliamas (matoma
// draugams, jei leidzia matomumas, ir savo sone „Dabar žaidžiu ir žiūriu“).
export async function startPlayingAction(fd: FormData) {
  const user = await ensureUser();
  const media = await ensureOwned(str(fd, "id"), user.id);
  await db.mediaItem.update({
    where: { id: media.id },
    data: { status: "PLAYING", activityAt: new Date() },
  });
  await go(`/media/${media.id}`);
}

// Parsiusti/atnaujinti asmens filmografija (bendras cache) - reikia prisijungti
export async function cachePersonAction(fd: FormData) {
  const user = await ensureUser();
  const id = str(fd, "id");
  if (!id) throw new Error("Truksta id");
  const tmdb = resolveTmdb(user);
  if (!tmdb.canSearch) return go("/nustatymai?skirtukas=integracijos");
  await cachePersonWorks(id, tmdb.readToken ?? undefined, tmdbLang(await getLocale()));
  await go(`/asmuo/${id}`);
}

// ----------------------------------------------------------------------
// Nustatymai
// ----------------------------------------------------------------------
// Savo raktas vienai paslaugai. Tušti laukai NEkeičiami. DB saugoma užšifruota.
export async function saveApiKeysAction(fd: FormData) {
  const user = await ensureUser();
  const data: Prisma.UserUpdateInput = {};
  for (const f of ["tmdbReadToken", "twitchClientId", "twitchClientSecret"] as const) {
    const v = str(fd, f, 2000);
    if (v !== null) data[f] = encryptSecret(v);
  }
  if (Object.keys(data).length > 0) {
    await db.user.update({ where: { id: user.id }, data });
  }
  await go("/nustatymai?skirtukas=integracijos");
}

export async function clearApiKeysAction(fd: FormData) {
  const user = await ensureUser();
  const service = str(fd, "service");
  if (service !== "tmdb" && service !== "igdb") throw new Error("Bloga paslauga");
  await db.user.update({
    where: { id: user.id },
    data:
      service === "tmdb"
        ? { tmdbReadToken: null, tmdbApiKey: null }
        : { twitchClientId: null, twitchClientSecret: null },
  });
  await go("/nustatymai?skirtukas=integracijos");
}

// Suaugusiuju turinio jungiklis: įsigalioja iškart, be atskiro „Išsaugoti“.
export async function setAdultPrefAction(allow: boolean) {
  const user = await ensureUser();
  await db.user.update({ where: { id: user.id }, data: { allowAdult: allow === true } });
  revalidatePath("/", "layout");
}
