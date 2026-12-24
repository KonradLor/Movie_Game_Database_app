import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import {
  friendLabel,
  getFriends,
  getFriendsNowPlaying,
  getFollowingIds,
  getIncomingRequests,
  getOutgoingRequests,
} from "@/lib/friends";
import { pickText } from "@/lib/locale";
import { pageTitleKey } from "@/lib/meta";
import { acceptFriendRequestAction, removeFriendshipAction, toggleFollowAction } from "@/lib/social-actions";
import { FRIEND_VISIBLE } from "@/lib/visibility";
import AddFriendForm from "@/components/AddFriendForm";
import ConfirmButton from "@/components/ConfirmButton";
import CopyButton from "@/components/CopyButton";
import Icon from "@/components/Icon";
import MediaTile from "@/components/MediaTile";
import PageHead from "@/components/PageHead";
import Poster from "@/components/Poster";
import SignInNeeded from "@/components/SignInNeeded";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("friends.title");

export default async function FriendsPage() {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations();
  const locale = await getLocale();

  const [friends, incoming, outgoing, followingIds, playing] = await Promise.all([
    getFriends(user.id),
    getIncomingRequests(user.id),
    getOutgoingRequests(user.id),
    getFollowingIds(user.id),
    getFriendsNowPlaying(user.id),
  ]);
  const following = new Set(followingIds);
  const activity = friends.length
    ? await db.mediaItem.findMany({
        where: { userId: { in: friends.map((f) => f.id) }, visibility: { in: FRIEND_VISIBLE }, status: "WATCHED" },
        orderBy: { activityAt: { sort: "desc", nulls: "last" } },
        take: 12,
      })
    : [];
  const nameById = new Map(friends.map((f) => [f.id, friendLabel(f)]));
  const initial = (s: string) => s.replace("#", "").charAt(0).toUpperCase();

  return (
    <main className="container-v2">
      <PageHead title={t("friends.title")} lead={t("friends.lead")} />
      <div className="grid-12 items-start">
        <div className="col-span-12 grid gap-6 lg:col-span-8">
          {incoming.length > 0 && (
            <section className="surface border-accent p-5">
              <h2 className="t-h3 flex items-center gap-2">{t("friends.incoming")} <span className="count">{incoming.length}</span></h2>
              <ul className="mt-2 divide-y divide-line">
                {incoming.map((fr) => (
                  <li key={fr.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="avatar" aria-hidden="true">{initial(friendLabel(fr.requester))}</span>
                    <span className="min-w-0 flex-1 font-medium">{friendLabel(fr.requester)}</span>
                    <form action={acceptFriendRequestAction}>
                      <input type="hidden" name="id" value={fr.id} />
                      <button type="submit" className="btn btn-primary btn-sm"><Icon name="check" /> {t("friends.accept")}</button>
                    </form>
                    <form action={removeFriendshipAction}>
                      <input type="hidden" name="id" value={fr.id} />
                      <button type="submit" className="btn btn-ghost btn-sm">{t("friends.decline")}</button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="surface p-5">
            <h2 className="t-h3">{t("friends.yourFriends")}</h2>
            {friends.length === 0 ? (
              <p className="t-small mt-2 text-fg-2">{t("friends.noFriends")}</p>
            ) : (
              <>
                <p className="t-small mt-1 text-fg-3">{t("follow.explain")}</p>
                <ul className="mt-2 divide-y divide-line">
                  {friends.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center gap-2 py-3">
                      <span className="avatar mr-1" aria-hidden="true">{initial(friendLabel(f))}</span>
                      <span className="min-w-0 flex-1 font-medium">
                        {friendLabel(f)} {f.name && <span className="t-small font-normal text-fg-3">#{f.userNumber}</span>}
                      </span>
                      <Link href={`/draugai/${f.userNumber}`} className="btn btn-secondary btn-sm">{t("friends.viewCollection")}</Link>
                      <form action={toggleFollowAction}>
                        <input type="hidden" name="targetId" value={f.id} />
                        <button type="submit" aria-pressed={following.has(f.id)} className="btn btn-secondary btn-sm">
                          {following.has(f.id) && <Icon name="check" className="text-ok" />}
                          {t(following.has(f.id) ? "follow.following" : "follow.follow")}
                        </button>
                      </form>
                      <ConfirmButton
                        action={removeFriendshipAction}
                        fields={{ id: f.friendshipId }}
                        title={t("friends.removeTitle", { name: friendLabel(f) })}
                        text={t("friends.confirmRemove")}
                        confirmLabel={t("friends.remove")}
                        className="btn btn-ghost btn-sm"
                      >
                        {t("friends.remove")}
                      </ConfirmButton>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {outgoing.length > 0 && (
            <section className="surface p-5">
              <h2 className="t-h3">{t("friends.outgoing")}</h2>
              <ul className="mt-2 divide-y divide-line">
                {outgoing.map((fr) => (
                  <li key={fr.id} className="flex items-center gap-3 py-3">
                    {/* Kol nepriimta, rodomas tik kodas, kurį žmogus pats įvedė */}
                    <span className="min-w-0 flex-1">#{fr.addressee.userNumber} <span className="t-small text-fg-3">({t("friends.waiting")})</span></span>
                    <form action={removeFriendshipAction}>
                      <input type="hidden" name="id" value={fr.id} />
                      <button type="submit" className="btn btn-ghost btn-sm">{t("friends.cancel")}</button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="col-span-12 grid gap-6 lg:col-span-4">
          <section className="surface p-5">
            <h2 className="t-h3">{t("friends.addByCode")}</h2>
            <p className="t-small mb-3 mt-1 text-fg-2">{t("friends.addHint")}</p>
            <AddFriendForm />
            <div className="mt-5 border-t border-line pt-4">
              <p className="t-small text-fg-2">{t("friends.yourCode")}</p>
              <div className="mt-1 flex items-center gap-3">
                <span className="t-h2">#{user.userNumber}</span>
                <CopyButton text={`#${user.userNumber}`} />
              </div>
              <p className="help">{t("friends.yourCodeHint")}</p>
            </div>
          </section>
          {playing.length > 0 && (
            <section className="surface p-5">
              <h2 className="t-h3">{t("now.friendsHeading")}</h2>
              <ul className="mt-2 divide-y divide-line">
                {playing.map((i) => {
                  const { title } = pickText(i, locale);
                  return (
                    <li key={i.id} className="flex items-center gap-3 py-3">
                      <Poster url={i.posterUrl} title={title} className="w-10 shrink-0 !rounded" decorative />
                      <p className="t-small min-w-0">
                        <span className="font-semibold">{friendLabel(i.user)}</span>
                        <Link href={`/media/${i.id}`} className="block text-fg-2 hover:underline">{title}</Link>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {activity.length > 0 && (
        <section className="mt-10">
          <h2 className="t-h2 mb-5">{t("friends.activity")}</h2>
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
            {activity.map((i) => (
              <MediaTile key={i.id} item={i} author={nameById.get(i.userId)} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
