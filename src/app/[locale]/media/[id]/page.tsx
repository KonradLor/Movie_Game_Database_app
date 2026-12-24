import type { Metadata } from "next";
import { cache } from "react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { CreditRole } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { pickText } from "@/lib/locale";
import { genreLabels } from "@/lib/genres";
import { pageTitle } from "@/lib/meta";
import { areFriends, friendLabel, getFriends } from "@/lib/friends";
import { canViewItem, publicName, visibleToFriend } from "@/lib/visibility";
import { markWatchedAction, startPlayingAction } from "@/lib/actions";
import EntryMenu from "@/components/EntryMenu";
import Icon from "@/components/Icon";
import Poster from "@/components/Poster";
import { Breadcrumbs, type Crumb } from "@/components/PageHead";
import RecommendButton from "@/components/RecommendButton";
import VisibilityRow from "@/components/VisibilityRow";

const CAT_KEY = { MOVIE: "movies", SERIES: "series", ANIME: "anime", DOCUMENTARY: "documentaries", GAME: "games" } as const;
const CREDITS: { role: CreditRole; key: string; max: number }[] = [
  { role: "DIRECTOR", key: "directors", max: 10 },
  { role: "ACTOR", key: "cast", max: 8 },
  { role: "STUDIO", key: "studios", max: 10 },
  { role: "DEVELOPER", key: "developers", max: 10 },
  { role: "PUBLISHER", key: "publishers", max: 10 },
];

// Įrašas tik tam, kam leidžia matomumas; kitaip - tas pats 404 kaip neegzistuojančiam.
// cache(): tą pačią patikrą naudoja ir puslapis, ir jo <title>.
const load = cache(async (id: string) => {
  const user = await getCurrentUser();
  const item = await db.mediaItem.findUnique({
    where: { id },
    include: {
      tags: { include: { tag: true } },
      credits: { include: { person: true, company: true } },
      user: { select: { name: true, userNumber: true } },
    },
  });
  if (!item) return null;
  const isOwner = user?.id === item.userId;
  const isFriend = !!user && !isOwner && (await areFriends(user.id, item.userId));
  if (!canViewItem(item, user?.id ?? null, isFriend)) return null;
  return { user, item, isOwner, isFriend };
});

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const data = await load((await params).id);
  const t = await getTranslations("notFound");
  return pageTitle(data ? pickText(data.item, await getLocale()).title : t("title"));
}

export default async function MediaDetailPage({ params }: Params) {
  const data = await load((await params).id);
  if (!data) notFound();
  const { user, item, isOwner, isFriend } = data;

  const t = await getTranslations();
  const locale = await getLocale();
  const format = await getFormatter();
  const { title, description } = pickText(item, locale);
  const isGame = item.type === "GAME";
  const playable = isGame || item.type === "SERIES" || item.type === "ANIME";
  const shareable = isOwner && visibleToFriend(item.visibility);
  const friends = shareable ? await getFriends(user!.id) : [];

  // Lankytojui rodomas tik vardas; draugo kodas matomas tik draugams.
  const ownerName = isFriend ? friendLabel(item.user) : (publicName(item.user.name) ?? t("visitor.member"));
  const crumbs: Crumb[] = isOwner
    ? [
        { label: t("home.title"), href: "/" },
        { label: t(`nav.${CAT_KEY[item.type]}`), href: `/?cat=${item.type}` },
        { label: title },
      ]
    : isFriend
      ? [
          { label: t("friends.title"), href: "/draugai" },
          { label: ownerName, href: `/draugai/${item.user.userNumber}` },
          { label: title },
        ]
      : [{ label: t("nav.home"), href: "/" }, { label: title }];

  // Vienas pagrindinis veiksmas pagal būseną (FR-07); kitas - meniu „Daugiau“.
  const start = { action: "start" as const, label: t(isGame ? "now.startGame" : "now.startWatch") };
  const watched = {
    action: "watched" as const,
    label:
      item.status === "PLAYING"
        ? t("now.finish")
        : item.status === "WATCHED"
          ? t(isGame ? "detail.playedAgain" : "detail.watchedAgain")
          : t(isGame ? "detail.markPlayed" : "detail.markWatched"),
  };
  const [primary, alt] =
    item.status === "PLAYING" ? [watched, null] : playable ? [start, watched] : [watched, start];

  // Saltinis retkarciais grazina ta pati asmeni du kartus -> vardas rodomas viena karta.
  const credits = CREDITS.map(({ role, key, max }) => {
    const seen = new Map<string, { href: string; name: string }>();
    for (const c of item.credits) {
      if (c.role !== role) continue;
      if (c.person) seen.set(c.person.id, { href: `/asmuo/${c.person.id}`, name: c.person.name });
      else if (c.company) seen.set(c.company.id, { href: `/studija/${c.company.id}`, name: c.company.name });
    }
    return { key, list: [...seen.values()].slice(0, max) };
  }).filter((c) => c.list.length > 0);

  const day = (d: Date) => format.dateTime(d, { dateStyle: "medium", timeZone: "UTC" });
  const statusLabel = t(`${isGame ? "statusGame" : "status"}.${item.status}`);
  const facts: { label: string; value: React.ReactNode }[] = [
    {
      label: t(isOwner ? "detail.myRating" : "form.rating"),
      value: item.rating ? (
        <>
          <span className="text-star" aria-hidden="true">
            {"★".repeat(item.rating)}
            <span className="text-fg-3">{"☆".repeat(5 - item.rating)}</span>
          </span>{" "}
          {item.rating} / 5
        </>
      ) : (
        <span className="text-fg-2">{t("detail.notRated")}</span>
      ),
    },
    {
      label: t(isGame ? "detail.timesPlayed" : "detail.timesWatched"),
      value: item.status === "WATCHLIST" ? t("detail.notYet") : t("card.times", { count: item.watchCount }),
    },
    { label: t("form.status"), value: statusLabel },
  ];
  const extra: [string, string][] = [];
  if (item.firstWatched) extra.push([t("form.firstWatched"), day(item.firstWatched)]);
  if (item.lastWatched) extra.push([t("form.lastWatched"), day(item.lastWatched)]);
  if (item.platform) extra.push([t("gameFields.platform"), t(`platform.${item.platform}`)]);
  if (item.playedHours != null) extra.push([t("gameFields.playedHours"), `${format.number(item.playedHours)} ${t("stats.hoursUnit")}`]);
  if (item.beatenHours != null) extra.push([t("gameFields.beatenHours"), `${format.number(item.beatenHours)} ${t("stats.hoursUnit")}`]);
  if (item.platinum) extra.push([t("gameFields.platinum"), "🏆"]);

  const source = item.igdbId ? "IGDB" : item.tmdbId ? "TMDB" : null;
  const meta = [t(`type.${item.type}`), item.year, item.durationMin && `${item.durationMin} ${t("card.minutes")}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="container-v2">
      <Breadcrumbs items={crumbs} />
      <div className="grid-12 mt-5">
        <div className="col-span-12 md:col-span-3">
          <div className="max-w-[282px]">
            <Poster url={item.posterUrl} title={title} eager className="!rounded-xl border border-line" />
            {source && <p className="t-caption mt-2 font-normal text-fg-3">{t("detail.source", { source })}</p>}
          </div>
        </div>

        <div className="col-span-12 grid content-start gap-6 md:col-span-9">
          <div>
            <p className="t-over !text-accent">{meta}</p>
            <h1 className="t-display mt-1 break-words">{title}</h1>
            {item.originalTitle && item.originalTitle !== title && (
              <p className="mt-1 text-fg-2">{t("form.originalTitle")}: {item.originalTitle}</p>
            )}
            {!isOwner && (
              <p className="t-small mt-3 flex items-center gap-2 text-fg-2">
                <span className="avatar" aria-hidden="true">{ownerName.replace("#", "").charAt(0).toUpperCase()}</span>
                {t("detail.entryOf", { name: ownerName })}
              </p>
            )}
            {isOwner && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <form action={primary!.action === "start" ? startPlayingAction : markWatchedAction}>
                  <input type="hidden" name="id" value={item.id} />
                  <button type="submit" className="btn btn-primary">
                    <Icon name={primary!.action === "start" ? "play" : "check"} /> {primary!.label}
                  </button>
                </form>
                <RecommendButton
                  mediaId={item.id}
                  title={title}
                  shareable={shareable}
                  friends={friends.map((f) => ({ id: f.id, label: friendLabel(f) }))}
                />
                <Link href={`/media/${item.id}/redaguoti`} className="btn btn-secondary">
                  <Icon name="edit" /> {t("actions.edit")}
                </Link>
                <EntryMenu id={item.id} title={title} source={source} alt={alt} />
              </div>
            )}
          </div>

          {isOwner && <VisibilityRow id={item.id} value={item.visibility} />}

          <section className="surface p-5">
            <h2 className="t-h3">{t(isOwner ? "detail.myEntry" : "detail.entry")}</h2>
            <dl className="mt-4 grid gap-4 md:grid-cols-3">
              {facts.map((f) => (
                <div key={f.label} className="surface-2 px-4 py-3">
                  <dt className="t-caption font-normal text-fg-3">{f.label}</dt>
                  <dd className="t-h3">{f.value}</dd>
                </div>
              ))}
            </dl>
            {extra.length > 0 && (
              <dl className="t-small mt-4 flex flex-wrap gap-x-8 gap-y-2">
                {extra.map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="text-fg-3">{k}:</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {item.opinion ? (
              <blockquote className="mt-4 whitespace-pre-wrap break-words border-l-2 border-accent pl-4">{item.opinion}</blockquote>
            ) : (
              isOwner && (
                <div className="dashed mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="t-small font-semibold">{t("detail.noOpinion")}</p>
                    <p className="t-small text-fg-2">{t("detail.noOpinionHint")}</p>
                  </div>
                  <Link href={`/media/${item.id}/redaguoti#mintys`} className="btn btn-secondary btn-sm">
                    <Icon name="plus" /> {t("detail.writeOpinion")}
                  </Link>
                </div>
              )
            )}
          </section>

          {description && <p className="max-w-[760px] whitespace-pre-line text-fg-2">{description}</p>}
          {item.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={t("detail.genres")}>
              {genreLabels(item.tags.map((x) => x.tag.name), locale).map((g) => (
                <li key={g} className="badge px-4 py-1">{g}</li>
              ))}
            </ul>
          )}
          {credits.length > 0 && (
            <dl className="surface grid grid-cols-[128px_1fr] gap-x-4 gap-y-3 p-5 text-sm">
              {credits.map((c) => (
                <div key={c.key} className="contents">
                  <dt className="text-fg-3">{t(`credits.${c.key}`)}</dt>
                  <dd>
                    {c.list.map((x, i) => (
                      <span key={x.href}>
                        {i > 0 && ", "}
                        <Link href={x.href} className="underline decoration-line underline-offset-4 hover:decoration-accent">{x.name}</Link>
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </main>
  );
}
