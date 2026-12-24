import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { resolveTmdb, resolveTwitch } from "@/lib/api-keys";
import { extractRuntime, extractTitle, extractYear, getDetails, posterUrl } from "@/lib/tmdb";
import { coverUrl, gameYear, getGameDetails, isAdultGame } from "@/lib/igdb";
import { APP_LOCALES, tmdbLang, toAppLocale } from "@/lib/locale";
import { genreLabels } from "@/lib/genres";

// GET /api/media/preview?source=tmdb&kind=movie&id=123&lang=lt  arba  ?source=igdb&id=456
// Pasirinkto kūrinio duomenys formai (LD4 E-4). NIEKO neišsaugo: įrašas sukuriamas tik
// paspaudus „Išsaugoti įrašą“.
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "login" }, { status: 401 });

  const p = req.nextUrl.searchParams;
  const id = Number(p.get("id"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "badRequest" }, { status: 400 });
  const lang = toAppLocale(p.get("lang"));

  // Ar šis kūrinys jau yra dienoraštyje (bet kurioje rūšyje)?
  const existing = await db.mediaItem.findFirst({
    where:
      p.get("source") === "igdb"
        ? { userId: user.id, igdbId: id }
        : {
            userId: user.id,
            tmdbId: id,
            OR: [
              { tmdbKind: p.get("kind") === "tv" ? "tv" : "movie" },
              { tmdbKind: null, type: p.get("kind") === "tv" ? { in: ["SERIES", "ANIME"] } : { in: ["MOVIE", "DOCUMENTARY"] } },
            ],
          },
    select: { id: true },
  });

  try {
    if (p.get("source") === "igdb") {
      const tw = resolveTwitch(user);
      if (!tw.canSearch || !tw.clientId || !tw.clientSecret) {
        return NextResponse.json({ error: "needKeys" }, { status: 403 });
      }
      const g = await getGameDetails(id, { clientId: tw.clientId, clientSecret: tw.clientSecret });
      if (!user.allowAdult && isAdultGame(g)) return NextResponse.json({ error: "adult" }, { status: 403 });
      return NextResponse.json({
        title: g.name,
        year: gameYear(g),
        durationMin: null,
        poster: coverUrl(g.cover?.image_id),
        locales: g.summary || g.storyline ? ["en"] : [],
        genres: genreLabels((g.genres ?? []).map((x) => x.name), lang),
        people: Boolean(g.involved_companies?.length),
        existingId: existing?.id ?? null,
      });
    }

    const tmdb = resolveTmdb(user);
    if (!tmdb.canSearch) return NextResponse.json({ error: "needKeys" }, { status: 403 });
    const kind = p.get("kind") === "tv" ? "tv" : "movie";
    const all = await Promise.all(
      APP_LOCALES.map((l) =>
        getDetails(kind, id, {
          token: tmdb.readToken ?? undefined,
          lang: tmdbLang(l),
          includeAdult: user.allowAdult,
        })
      )
    );
    const by = Object.fromEntries(APP_LOCALES.map((l, i) => [l, all[i]]));
    const en = by.en;
    if (!user.allowAdult && en.adult === true) return NextResponse.json({ error: "adult" }, { status: 403 });
    return NextResponse.json({
      title: extractTitle(by[lang]),
      year: extractYear(en),
      durationMin: extractRuntime(en),
      poster: posterUrl(en.poster_path, "w342"),
      locales: APP_LOCALES.filter((l) => by[l].overview),
      genres: genreLabels((en.genres ?? []).map((x) => x.name), lang),
      people: Boolean(en.credits?.cast?.length),
      existingId: existing?.id ?? null,
    });
  } catch (e) {
    console.error("[preview]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "source" }, { status: 502 });
  }
}
