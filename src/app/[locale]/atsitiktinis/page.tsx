import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import SignInNeeded from "@/components/SignInNeeded";

// Mygtukas „Atsitiktinis įrašas“: nukreipia į atsitiktinį savo dienoraščio įrašą.
export default async function RandomPage() {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const where = { userId: user.id, status: { not: "WATCHLIST" as const } };
  const count = await db.mediaItem.count({ where });
  const item = count
    ? await db.mediaItem.findFirst({ where, orderBy: { id: "asc" }, skip: Math.floor(Math.random() * count), select: { id: true } })
    : null;
  redirect({ href: item ? `/media/${item.id}` : "/", locale: await getLocale() });
}
