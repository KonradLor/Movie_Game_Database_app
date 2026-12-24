import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { verbKey } from "@/lib/activity";
import { markWatchedAction } from "@/lib/actions";
import { addRecommendationAction, laterRecommendationAction } from "@/lib/social-actions";
import { friendLabel, getFriendsFeed, getFriendsNowPlaying, getMyNowPlaying } from "@/lib/friends";
import { pickText } from "@/lib/locale";
import Poster from "./Poster";

const card = "surface p-5";

// Pradžios šonas (LD4 E-2): ką pats dabar žiūri, draugų veikla, rekomendacijos, „Šią dieną“.
export default async function HomeAside({ userId }: { userId: string }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const format = await getFormatter();
  const text = (i: { title: string; translations?: unknown }) =>
    pickText({ ...i, description: null }, locale).title;

  // Šiandiena Lietuvoje (serveris dirba UTC): „2026-12-24“.
  const [thisYear, month, day] = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vilnius" })
    .format(new Date()).split("-").map(Number);
  const [mine, playing, feed, recs, unread, dated] = await Promise.all([
    getMyNowPlaying(userId),
    getFriendsNowPlaying(userId, 1),
    getFriendsFeed(userId, { take: 3, skipPlaying: true }),
    db.recommendation.findMany({
      where: { toId: userId, readAt: null },
      orderBy: { createdAt: "desc" },
      take: 1,
      include: { from: { select: { name: true, userNumber: true } } },
    }),
    db.recommendation.count({ where: { toId: userId, readAt: null } }),
    db.mediaItem.findMany({
      where: { userId, OR: [{ firstWatched: { not: null } }, { lastWatched: { not: null } }] },
      select: { id: true, title: true, translations: true, firstWatched: true, lastWatched: true },
    }),
  ]);

  // „Šią dieną“ ankstesniais metais. Datos be laiko saugomos kaip UTC vidurnaktis.
  const onThisDay = dated.flatMap((i) => {
    const years = [i.firstWatched, i.lastWatched]
      .filter((d): d is Date => !!d)
      .filter((d) => d.getUTCMonth() + 1 === month && d.getUTCDate() === day)
      .map((d) => d.getUTCFullYear())
      .filter((y) => y !== thisYear);
    return years.length ? [{ ...i, year: Math.min(...years) }] : [];
  });

  const live = playing[0];
  const rec = recs[0];

  return (
    <aside className="col-span-12 grid content-start gap-6 md:grid-cols-2 lg:col-span-3 lg:grid-cols-1">
      {mine.length > 0 && (
        <section className={card}>
          <h2 className="t-h3">{t("now.myHeading")}</h2>
          <ul className="mt-3 divide-y divide-line">
            {mine.slice(0, 4).map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2.5">
                <Poster url={i.posterUrl} title={text(i)} className="w-9 shrink-0 !rounded" decorative />
                <Link href={`/media/${i.id}`} className="t-small min-w-0 flex-1 font-semibold hover:underline">{text(i)}</Link>
                <form action={markWatchedAction}>
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" className="btn btn-secondary btn-sm">{t("now.finish")}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <h2 className="t-h3">{t("follow.homeHeading")}</h2>
        {live && (
          <Link href={`/media/${live.id}`} className="surface-2 mt-3 flex gap-3 p-3 hover:border-accent">
            <Poster url={live.posterUrl} title={text(live)} className="w-14 shrink-0 self-start" decorative />
            <span className="t-small min-w-0">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase text-live">
                <span className="dot" />
                {t(live.type === "GAME" ? "follow.liveGame" : "follow.liveWatch")}
              </span>
              <span className="mt-1 block font-semibold">{friendLabel(live.user)}</span>
              <span className="block text-fg-2">{text(live)}</span>
              {live.activityAt && (
                <span className="t-caption block font-normal text-fg-3">
                  {t("follow.started", { ago: format.relativeTime(live.activityAt) })}
                </span>
              )}
            </span>
          </Link>
        )}
        {feed.length > 0 ? (
          <ul className="mt-3 divide-y divide-line">
            {feed.map((i) => (
              <li key={i.id} className="flex gap-3 py-3">
                <span className="avatar" aria-hidden="true">{friendLabel(i.user).replace("#", "").charAt(0).toUpperCase()}</span>
                <p className="t-small min-w-0 text-fg-2">
                  <span className="font-semibold text-fg">{friendLabel(i.user)}</span>{" "}
                  {t(`follow.${verbKey(i.type, i.status, i.rating)}`)}{" "}
                  <Link href={`/media/${i.id}`} className="text-fg hover:underline">{t("follow.quoted", { title: text(i) })}</Link>
                  {i.status === "WATCHED" && i.rating && <span className="whitespace-nowrap font-semibold text-star"> ★ {i.rating}</span>}
                  <span className="t-caption block font-normal text-fg-3">{format.relativeTime(i.activityAt ?? i.createdAt)}</span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          !live && <p className="t-small mt-2 text-fg-2">{t("follow.homeEmpty")}</p>
        )}
        <Link href={feed.length || live ? "/sekimas" : "/draugai"} className="link t-small mt-2 inline-block">
          {t(feed.length || live ? "follow.seeAll" : "rec.inviteFriend")} →
        </Link>
      </section>

      <section className={card}>
        <h2 className="t-h3 flex items-center gap-2">
          {t("rec.homeHeading")}
          {unread > 0 && <span className="count">{unread}</span>}
        </h2>
        {rec ? (
          <div className="mt-3 flex gap-3">
            <Poster url={rec.mediaPoster} title={rec.mediaTitle} className="w-14 shrink-0 self-start" decorative />
            <div className="min-w-0">
              <p className="t-small font-semibold">{rec.mediaTitle}</p>
              <p className="t-caption font-normal text-fg-3">
                {t("rec.fromWhen", { name: friendLabel(rec.from), ago: format.relativeTime(rec.createdAt) })}
              </p>
              {rec.message && <p className="t-small mt-1.5 break-words text-fg-2">{t("follow.quoted", { title: rec.message })}</p>}
            </div>
          </div>
        ) : (
          <p className="t-small mt-2 text-fg-2">{t("rec.homeEmpty")}</p>
        )}
        {rec && (
          <div className="mt-3 flex flex-wrap gap-1">
            <form action={addRecommendationAction}>
              <input type="hidden" name="id" value={rec.id} />
              <button type="submit" className="btn btn-primary btn-sm">{t(rec.mediaType === "GAME" ? "rec.toPlaylist" : "rec.toWatchlist")}</button>
            </form>
            <form action={laterRecommendationAction}>
              <input type="hidden" name="id" value={rec.id} />
              <button type="submit" className="btn btn-ghost btn-sm">{t("rec.later")}</button>
            </form>
          </div>
        )}
        <Link href="/rekomendacijos" className="link t-small mt-3 inline-block">{t("rec.seeAll")} →</Link>
      </section>

      {onThisDay.length > 0 && (
        <section className={card}>
          <h2 className="t-h3">{t("onThisDay.title")}</h2>
          <ul className="t-small mt-2 grid gap-1.5">
            {onThisDay.slice(0, 5).map((i) => (
              <li key={i.id}>
                <span className="tabular-nums text-fg-3">{i.year}</span>{" "}
                <Link href={`/media/${i.id}`} className="font-medium hover:underline">{text(i)}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
