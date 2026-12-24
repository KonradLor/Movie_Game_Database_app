import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { Link } from "@/i18n/navigation";
import { markWatchedAction } from "@/lib/actions";
import { pageTitleKey } from "@/lib/meta";
import Icon from "@/components/Icon";
import MediaTile from "@/components/MediaTile";
import PageHead, { EmptyState } from "@/components/PageHead";
import SignInNeeded from "@/components/SignInNeeded";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("watchlist.title");

const PAGE = 24;

export default async function WatchlistPage({ searchParams }: { searchParams: Promise<{ rodyti?: string }> }) {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations();
  const take = Math.min(5000, Math.max(PAGE, parseInt((await searchParams).rodyti ?? "", 10) || PAGE));
  const where = { status: "WATCHLIST", userId: user.id } as const;
  const [items, total] = await Promise.all([
    db.mediaItem.findMany({ where, orderBy: { createdAt: "desc" }, take }),
    db.mediaItem.count({ where }),
  ]);

  return (
    <main className="container-v2">
      <PageHead title={t("watchlist.title")} lead={t("watchlist.lead", { count: total })} />
      {items.length === 0 ? (
        <EmptyState title={t("watchlist.empty")} text={t("watchlist.emptyText")}>
          <Link href="/prideti" className="btn btn-primary"><Icon name="plus" /> {t("actions.add")}</Link>
        </EmptyState>
      ) : (
        <>
          <h2 className="sr-only">{t("home.entries")}</h2>
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
            {items.map((i) => (
              <MediaTile key={i.id} item={i}>
                <form action={markWatchedAction}>
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" className="btn btn-secondary btn-sm w-full">
                    <Icon name="check" /> {t(i.type === "GAME" ? "watchlist.markPlayed" : "watchlist.markWatched")}
                  </button>
                </form>
              </MediaTile>
            ))}
          </div>
          <div className="mt-8 flex items-center justify-center gap-4 text-sm text-fg-2">
            <span role="status">{t("home.showing", { shown: items.length, total })}</span>
            {items.length < total && (
              <Link href={`/noriu?rodyti=${take + PAGE}`} scroll={false} className="btn btn-secondary btn-sm">{t("home.showMore")}</Link>
            )}
          </div>
        </>
      )}
    </main>
  );
}
