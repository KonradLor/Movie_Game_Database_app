import type { Metadata } from "next";
import { cache } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { pickText } from "@/lib/locale";
import { pageTitle } from "@/lib/meta";
import { cachePersonAction, importTmdbAction } from "@/lib/actions";
import type { CachedWork } from "@/lib/people-cache";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import Poster from "@/components/Poster";

const load = cache((id: string) => db.person.findUnique({ where: { id } }));
type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const person = await load((await params).id);
  return pageTitle(person?.name ?? (await getTranslations("notFound"))("title"));
}

export default async function PersonPage({ params }: Params) {
  const person = await load((await params).id);
  if (!person) notFound();
  const t = await getTranslations();
  const locale = await getLocale();
  const user = await getCurrentUser();
  const works = (person.cachedWorks as unknown as CachedWork[] | null) || [];

  // Person yra bendras cache, todel irasai visada filtruojami pagal DABARTINI vartotoja.
  const [credits, owned] = user
    ? await Promise.all([
        db.credit.findMany({
          where: { personId: person.id, media: { userId: user.id } },
          select: { character: true, media: { select: { id: true, title: true, description: true, translations: true } } },
        }),
        db.mediaItem.findMany({
          where: { userId: user.id, tmdbId: { in: works.map((w) => w.tmdbId) } },
          select: { id: true, tmdbId: true, tmdbKind: true },
        }),
      ])
    : [[], []];
  // Vienas asmuo gali tureti kelis kreditus tam paciam kuriniui (rezisierius IR scenaristas).
  const mine = [...new Map(credits.map((c) => [c.media.id, c])).values()];

  return (
    <main className="container-v2">
      <PageHead title={person.name} crumbs={[{ label: t("nav.home"), href: "/" }, { label: person.name }]} />
      <div className="grid-12 items-start">
        <div className="col-span-12 md:col-span-3">
          <Poster url={person.photoUrl} title={person.name} className="max-w-[282px] !rounded-xl border border-line" eager />
        </div>
        <div className="col-span-12 grid gap-6 md:col-span-9">
          {person.bio && <p className="max-w-[760px] whitespace-pre-line text-fg-2">{person.bio}</p>}
          {user && person.tmdbId && (
            <form action={cachePersonAction}>
              <input type="hidden" name="id" value={person.id} />
              <button type="submit" className="btn btn-secondary">
                <Icon name={works.length ? "refresh" : "plus"} /> {t(works.length ? "detail.refreshPerson" : "detail.moreInfo")}
              </button>
            </form>
          )}
          {mine.length > 0 && (
            <section className="surface p-5">
              <h2 className="t-h3">{t("detail.inCollection")}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {mine.map((c) => (
                  <li key={c.media.id}>
                    <Link href={`/media/${c.media.id}`} className="chip">
                      {pickText(c.media, locale).title}
                      {c.character && <span className="text-fg-3">{c.character}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {works.length > 0 && (
        <section className="mt-10">
          <h2 className="t-h2 mb-5">{t("detail.filmography")} <span className="text-fg-3">{works.length}</span></h2>
          <ul className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
            {works.map((w) => {
              const own = owned.find((o) => o.tmdbId === w.tmdbId && (!o.tmdbKind || o.tmdbKind === w.tmdbType));
              return (
                <li key={`${w.tmdbType}-${w.tmdbId}`} className="tile">
                  <Poster url={w.poster} title={w.title} decorative />
                  <h3 className="mt-2 truncate text-sm font-semibold" title={w.title}>{w.title}</h3>
                  <p className="t-caption truncate font-normal text-fg-3">{[w.year, w.role].filter(Boolean).join(" · ")}</p>
                  {user && (
                    <div className="mt-auto pt-3">
                      {own ? (
                        <Link href={`/media/${own.id}`} className="btn btn-ghost btn-sm w-full"><Icon name="check" /> {t("detail.ownedBadge")}</Link>
                      ) : (
                        <form action={importTmdbAction}>
                          <input type="hidden" name="tmdbId" value={w.tmdbId} />
                          <input type="hidden" name="tmdbType" value={w.tmdbType} />
                          <input type="hidden" name="type" value={w.tmdbType === "movie" ? "MOVIE" : "SERIES"} />
                          <button type="submit" className="btn btn-secondary btn-sm w-full"><Icon name="plus" /> {t("detail.addWatchlist")}</button>
                        </form>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
