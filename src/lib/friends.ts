// Draugystes uzklausos. Draugyste abipuse: bet kuri Friendship eilute su
// status=ACCEPTED reiskia, kad requester ir addressee yra draugai (nesvarbu kryptis).

import type { MediaStatus } from "@prisma/client";
import { db } from "./db";
import { FRIEND_VISIBLE } from "./visibility";

// Priimtu draugu vartotoju id sarasas (be dublikatu - jei del lenktyniu susikure
// abikrypciai rysiai (A->B ir B->A), draugas nepasikartoja).
export async function getFriendUserIds(userId: string): Promise<string[]> {
  const rows = await db.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    select: { requesterId: true, addresseeId: true },
  });
  return [
    ...new Set(
      rows.map((r) => (r.requesterId === userId ? r.addresseeId : r.requesterId))
    ),
  ];
}

// Ar a ir b yra draugai (ACCEPTED, bet kuria kryptimi).
export async function areFriends(a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const row = await db.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { requesterId: a, addresseeId: b },
        { requesterId: b, addresseeId: a },
      ],
    },
    select: { id: true },
  });
  return Boolean(row);
}

// Draugu User irasai (naujausi virsuje) + friendshipId (kad butu galima pasalinti).
export async function getFriends(userId: string) {
  const rows = await db.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    include: { requester: true, addressee: true },
    orderBy: { updatedAt: "desc" },
  });
  const mapped = rows.map((r) => {
    const friend = r.requesterId === userId ? r.addressee : r.requester;
    return { ...friend, friendshipId: r.id };
  });
  // dedup pagal draugo id (jei del lenktyniu susikure abikrypciai rysiai)
  const seen = new Set<string>();
  return mapped.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

// Gautos (man skirtos) laukiancios uzklausos.
export async function getIncomingRequests(userId: string) {
  return db.friendship.findMany({
    where: { status: "PENDING", addresseeId: userId },
    include: { requester: true },
    orderBy: { createdAt: "desc" },
  });
}

// Mano issiustos laukiancios uzklausos.
export async function getOutgoingRequests(userId: string) {
  return db.friendship.findMany({
    where: { status: "PENDING", requesterId: userId },
    include: { addressee: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getPendingIncomingCount(userId: string): Promise<number> {
  return db.friendship.count({ where: { status: "PENDING", addresseeId: userId } });
}

export async function getUnreadRecommendationCount(userId: string): Promise<number> {
  return db.recommendation.count({ where: { toId: userId, readAt: null } });
}

// ----------------------------------------------------------------------
// Sekimas (Follow) - kryptinis: userId seka kitus.
// ----------------------------------------------------------------------

// Kuriuos vartotojus userId seka.
export async function getFollowingIds(userId: string): Promise<string[]> {
  const rows = await db.follow.findMany({
    where: { followerId: userId },
    select: { followingId: true },
  });
  return rows.map((r) => r.followingId);
}

export async function isFollowing(userId: string, targetId: string): Promise<boolean> {
  const row = await db.follow.findUnique({
    where: { followerId_followingId: { followerId: userId, followingId: targetId } },
    select: { id: true },
  });
  return Boolean(row);
}

const FEED_STATUSES: MediaStatus[] = ["WATCHED", "WATCHLIST", "PLAYING"];

// Kuriu zmoniu veikla rodoma: visi draugai arba tik sekami. Sekami VISADA susikerta su
// dabartiniais draugais - like „Follow“ irasas be draugystes nieko neatveria (NFR-07).
async function feedUserIds(userId: string, followedOnly: boolean): Promise<string[]> {
  const friends = await getFriendUserIds(userId);
  if (!followedOnly || friends.length === 0) return friends;
  const following = new Set(await getFollowingIds(userId));
  return friends.filter((id) => following.has(id));
}

// Draugu veikla: ka ziurejo/zaide, ka nori paziureti ir ka dabar zaidzia/ziuri. Rodomi
// tik draugui matomi irasai („Draugams“ ir „Visiems“). Rikiuojama pagal activityAt (kad
// "pazymejo ziureta" ar "pradejo zaisti" irgi issoktu i virsu).
export async function getFriendsFeed(
  userId: string,
  { take = 20, followedOnly = false, skipPlaying = false } = {}
) {
  const ids = await feedUserIds(userId, followedOnly);
  if (ids.length === 0) return [];
  return db.mediaItem.findMany({
    where: {
      userId: { in: ids },
      visibility: { in: FRIEND_VISIBLE },
      status: { in: skipPlaying ? ["WATCHED", "WATCHLIST"] : FEED_STATUSES },
    },
    orderBy: { activityAt: { sort: "desc", nulls: "last" } },
    take,
    include: { user: { select: { name: true, userNumber: true } } },
  });
}

// "Nauja veikla" skaicius prie meniu punkto: kiek SEKAMU draugu veiklos atsirado nuo
// paskutinio karto (since = User.followFeedSeenAt). null = niekada ziureta.
export async function getNewFollowingActivityCount(
  userId: string,
  since: Date | null
): Promise<number> {
  const ids = await feedUserIds(userId, true);
  if (ids.length === 0) return 0;
  return db.mediaItem.count({
    where: {
      userId: { in: ids },
      visibility: { in: FRIEND_VISIBLE },
      status: { in: FEED_STATUSES },
      ...(since ? { activityAt: { gt: since } } : {}),
    },
  });
}

// VISU draugu "dabar zaidziu/ziuriu" (PLAYING) irasai. Naujausiai pradeti virsuje.
export async function getFriendsNowPlaying(userId: string, take = 20) {
  const ids = await getFriendUserIds(userId);
  if (ids.length === 0) return [];
  return db.mediaItem.findMany({
    where: { userId: { in: ids }, visibility: { in: FRIEND_VISIBLE }, status: "PLAYING" },
    orderBy: { activityAt: { sort: "desc", nulls: "last" } },
    take,
    include: { user: { select: { name: true, userNumber: true } } },
  });
}

// Tavo paties "dabar zaidziu/ziuriu" (PLAYING) irasai su "Baigiau" mygtuku.
export async function getMyNowPlaying(userId: string) {
  return db.mediaItem.findMany({
    where: { userId, status: "PLAYING" },
    orderBy: { activityAt: { sort: "desc", nulls: "last" } },
  });
}

// Vardas draugams: tarp draugu matomas ir draugo kodas.
export function friendLabel(u: { name: string | null; userNumber: number }): string {
  return u.name || `#${u.userNumber}`;
}
