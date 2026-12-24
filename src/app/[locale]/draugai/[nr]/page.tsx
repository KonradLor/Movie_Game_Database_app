import type { Metadata } from "next";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { areFriends, friendLabel } from "@/lib/friends";
import { pageTitle } from "@/lib/meta";
import { FRIEND_VISIBLE } from "@/lib/visibility";
import { Link } from "@/i18n/navigation";
import MediaTile from "@/components/MediaTile";
import PageHead, { EmptyState } from "@/components/PageHead";

const PAGE = 24;
type Props = { params: Promise<{ nr: string }>; searchParams: Promise<{ rodyti?: string }> };

// Draugas pagal kodą; ne draugui - null (404), kad nebūtų galima tikrinti, kas registruotas.
const loadFriend = cache(async (nr: string) => {
  const user = await getCurrentUser();
  if (!user || !/^\d{1,9}$/.test(nr)) return null;
  const friend = await db.user.findUnique({
    where: { userNumber: parseInt(nr, 10) },
    select: { id: true, name: true, userNumber: true },
  });
  if (!friend) return null;
  if (friend.id === user.id) redirect("/"); // savo kolekcija - namie
  return (await areFriends(user.id, friend.id)) ? friend : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const friend = await loadFriend((await params).nr);
  const t = await getTranslations();
  return pageTitle(friend ? t("friendCol.title", { name: friendLabel(friend) }) : t("notFound.title"));
}

export default async function FriendCollectionPage({ params, searchParams }: Props) {
  const friend = await loadFriend((await params).nr);
  if (!friend) notFound();
  const t = await getTranslations();
  const name = friendLabel(friend);
  const take = Math.min(5000, Math.max(PAGE, parseInt((await searchParams).rodyti ?? "", 10) || PAGE));

  const where = { userId: friend.id, visibility: { in: FRIEND_VISIBLE }, status: { in: ["WATCHED" as const, "PLAYING" as const] } };
  const [items, total] = await Promise.all([
    db.mediaItem.findMany({ where, orderBy: { createdAt: "desc" }, take }),
    db.mediaItem.count({ where }),
  ]);

  return (
    <main className="container-v2">
      <PageHead
        title={t("friendCol.title", { name })}
        lead={t("friendCol.subtitle")}
        crumbs={[{ label: t("friends.title"), href: "/draugai" }, { label: name }]}
      />
      {items.length === 0 ? (
        <EmptyState title={t("friendCol.empty")} />
      ) : (
        <>
          <h2 className="sr-only">{t("home.entries")}</h2>
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
            {items.map((i) => (
              <MediaTile key={i.id} item={i} />
            ))}
          </div>
          <div className="mt-8 flex items-center justify-center gap-4 text-sm text-fg-2">
            <span role="status">{t("home.showing", { shown: items.length, total })}</span>
            {items.length < total && (
              <Link href={`/draugai/${friend.userNumber}?rodyti=${take + PAGE}`} scroll={false} className="btn btn-secondary btn-sm">{t("home.showMore")}</Link>
            )}
          </div>
        </>
      )}
    </main>
  );
}
