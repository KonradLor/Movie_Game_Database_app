import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { sameWork } from "@/lib/activity";
import { friendLabel, getFriendUserIds } from "@/lib/friends";
import { pageTitleKey } from "@/lib/meta";
import { addRecommendationAction, dismissRecommendationAction } from "@/lib/social-actions";
import { publicPoster } from "@/lib/poster";
import { canViewItem } from "@/lib/visibility";
import PageHead, { EmptyState } from "@/components/PageHead";
import Poster from "@/components/Poster";
import SignInNeeded from "@/components/SignInNeeded";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("rec.title");

export default async function RecommendationsPage() {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations();
  const format = await getFormatter();

  const [recs, friendIds, mine] = await Promise.all([
    db.recommendation.findMany({
      where: { toId: user.id },
      include: {
        from: { select: { name: true, userNumber: true } },
        media: { select: { id: true, userId: true, visibility: true, tmdbId: true, igdbId: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    getFriendUserIds(user.id),
    db.mediaItem.findMany({
      where: { userId: user.id },
      select: { id: true, type: true, title: true, tmdbId: true, igdbId: true },
    }),
  ]);
  const friends = new Set(friendIds);

  // Pazymim perskaitytomis (skaicius meniu juostoje isnyks kitame puslapyje).
  // recs jau atmintyje - "nauja" zymos dar rodomos sioje perziuroje.
  if (recs.some((r) => r.readAt === null)) {
    await db.recommendation.updateMany({
      where: { toId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  return (
    <main className="container-v2">
      <PageHead title={t("rec.title")} lead={t("rec.inboxHint")} />
      {recs.length === 0 ? (
        <EmptyState title={t("rec.empty")} text={t("rec.emptyText")}>
          <Link href="/draugai" className="btn btn-primary">{t("friends.title")}</Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-6 lg:grid-cols-2">
          {recs.map((r) => {
            // Nuoroda ir šaltinio id - tik jei įrašą vis dar leidžiama matyti (NFR-07).
            const media = r.media && canViewItem(r.media, user.id, friends.has(r.media.userId)) ? r.media : null;
            const owned = mine.find(
              (m) =>
                m.type === r.mediaType && sameWork(m, media ?? { title: r.mediaTitle })
            );
            return (
              <li key={r.id} className="surface flex gap-4 p-4">
                <Poster url={media ? r.mediaPoster : publicPoster(r.mediaPoster)} title={r.mediaTitle} className="w-24 shrink-0 self-start" decorative />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="t-h3 min-w-0 break-words">{r.mediaTitle}</h2>
                    {r.readAt === null && <span className="badge shrink-0">{t("rec.new")}</span>}
                  </div>
                  <p className="t-small text-fg-3">
                    {t(`type.${r.mediaType}`)} · {t("rec.fromWhen", { name: friendLabel(r.from), ago: format.relativeTime(r.createdAt) })}
                  </p>
                  {r.message && <p className="mt-2 break-words text-fg-2">{t("follow.quoted", { title: r.message })}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                    {owned ? (
                      <Link href={`/media/${owned.id}`} className="btn btn-secondary btn-sm">{t("rec.inDiary")}</Link>
                    ) : (
                      <form action={addRecommendationAction}>
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit" className="btn btn-primary btn-sm">{t(r.mediaType === "GAME" ? "rec.toPlaylist" : "rec.toWatchlist")}</button>
                      </form>
                    )}
                    {media && <Link href={`/media/${media.id}`} className="btn btn-secondary btn-sm">{t("rec.viewDetails")}</Link>}
                    <form action={dismissRecommendationAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <button type="submit" className="btn btn-ghost btn-sm">{t("rec.dismiss")}</button>
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
