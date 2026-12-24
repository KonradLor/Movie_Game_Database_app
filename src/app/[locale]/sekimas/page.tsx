import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { verbKey } from "@/lib/activity";
import { friendLabel, getFriendsFeed } from "@/lib/friends";
import { pickText } from "@/lib/locale";
import { pageTitleKey } from "@/lib/meta";
import PageHead, { EmptyState } from "@/components/PageHead";
import Poster from "@/components/Poster";
import SignInNeeded from "@/components/SignInNeeded";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("nav.activity");

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ rodyti?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations();
  const locale = await getLocale();
  const format = await getFormatter();
  const followedOnly = (await searchParams).rodyti === "sekami";

  const prevSeen = user.followFeedSeenAt;
  // seenAt fiksuojam PRIES skaityma: veikla, atsiradusi skaitymo metu, nebus
  // "prarasta" (kitas badge ja dar suskaiciuos, nes activityAt > seenAt).
  const seenAt = new Date();
  const items = await getFriendsFeed(user.id, { take: 40, followedOnly });
  await db.user.update({ where: { id: user.id }, data: { followFeedSeenAt: seenAt } });

  return (
    <main className="container-v2">
      <PageHead title={t("nav.activity")} lead={t("follow.lead")}>
        <nav className="seg" aria-label={t("follow.filter")}>
          <Link href="/sekimas" aria-current={!followedOnly ? "true" : undefined} className={`seg-item ${!followedOnly ? "on" : ""}`}>{t("follow.allFriends")}</Link>
          <Link href="/sekimas?rodyti=sekami" aria-current={followedOnly ? "true" : undefined} className={`seg-item ${followedOnly ? "on" : ""}`}>{t("follow.followedOnly")}</Link>
        </nav>
      </PageHead>

      {items.length === 0 ? (
        <EmptyState title={t("follow.empty")} text={t(followedOnly ? "follow.emptyFollowed" : "follow.homeEmpty")}>
          <Link href="/draugai" className="btn btn-primary">{t("friends.title")}</Link>
        </EmptyState>
      ) : (
        <ul className="surface max-w-[792px] divide-y divide-line px-5">
          {items.map((i) => {
            const { title } = pickText(i, locale);
            const isNew = !prevSeen || (i.activityAt !== null && i.activityAt > prevSeen);
            return (
              <li key={i.id} className="flex items-center gap-4 py-4">
                <Poster url={i.posterUrl} title={title} className="w-12 shrink-0 !rounded" decorative />
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="font-semibold">{friendLabel(i.user)}</span>{" "}
                    <span className="text-fg-2">{t(`follow.${verbKey(i.type, i.status, i.rating)}`)}</span>{" "}
                    <Link href={`/media/${i.id}`} className="font-medium hover:underline">{t("follow.quoted", { title })}</Link>
                    {i.status === "WATCHED" && i.rating && <span className="whitespace-nowrap font-semibold text-star"> ★ {i.rating}</span>}
                  </p>
                  <p className="t-small text-fg-3">
                    {t(`type.${i.type}`)} · {format.relativeTime(i.activityAt ?? i.createdAt)}
                  </p>
                </div>
                {isNew && <span className="badge">{t("follow.new")}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
