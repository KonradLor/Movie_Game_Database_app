import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { pageTitleKey } from "@/lib/meta";
import AdminNav from "@/components/AdminNav";
import PageHead from "@/components/PageHead";

export async function generateMetadata(): Promise<Metadata> {
  return pageTitleKey((await getCurrentUser())?.isAdmin ? "feedbackAdmin.crumb" : "notFound.title");
}

// Admin apžvalga: vartotojai ir bendri skaičiai. „Tik man“ įrašų pavadinimai čia nerodomi:
// pažadas „matysi tik tu“ galioja ir administratoriui (NFR-07).
export default async function AdminPage() {
  const me = await getCurrentUser();
  if (!me?.isAdmin) notFound();
  const t = await getTranslations("adminOverview");
  const tt = await getTranslations("type");
  const format = await getFormatter();

  const [users, watchedByUser, totalItems, recent] = await Promise.all([
    db.user.findMany({
      orderBy: { userNumber: "asc" },
      select: { id: true, userNumber: true, name: true, email: true, isAdmin: true, createdAt: true, _count: { select: { mediaItems: true } } },
    }),
    db.mediaItem.groupBy({ by: ["userId"], where: { status: "WATCHED" }, _count: { _all: true } }),
    db.mediaItem.count(),
    db.mediaItem.findMany({
      where: { visibility: { in: ["EVERYONE", "PUBLIC"] } },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { id: true, title: true, year: true, type: true, user: { select: { name: true, userNumber: true } } },
    }),
  ]);
  const watched = new Map(watchedByUser.map((w) => [w.userId, w._count._all]));
  const totalWatched = [...watched.values()].reduce((a, b) => a + b, 0);
  const th = "pb-3 pr-4 font-medium";

  return (
    <main className="container-v2">
      <PageHead title={t("title")} lead={t("lead")}>
        <AdminNav current="overview" />
      </PageHead>
      <dl className="mb-6 grid gap-6 md:grid-cols-3">
        {[
          [t("users"), users.length],
          [t("items"), totalItems],
          [t("watched"), totalWatched],
        ].map(([k, v]) => (
          <div key={k} className="surface p-5">
            <dt className="t-small text-fg-2">{k}</dt>
            <dd className="t-h1 mt-1">{format.number(v as number)}</dd>
          </div>
        ))}
      </dl>
      <section className="surface mb-6 overflow-x-auto p-5">
        <h2 className="t-h3 mb-4">{t("users")}</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[13px] text-fg-3">
              <th scope="col" className={th}>#</th>
              <th scope="col" className={th}>{t("user")}</th>
              <th scope="col" className={th}>{t("role")}</th>
              <th scope="col" className={`${th} text-right`}>{t("items")}</th>
              <th scope="col" className={`${th} text-right`}>{t("watched")}</th>
              <th scope="col" className="pb-3 text-right font-medium">{t("joined")}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className="py-3 pr-4 text-fg-3">{u.userNumber}</td>
                <td className="py-3 pr-4">
                  <span className="font-medium">{u.name || u.email || "—"}</span>
                  {u.email && u.name && <span className="block text-[13px] text-fg-3">{u.email}</span>}
                </td>
                <td className="py-3 pr-4">{u.isAdmin ? <span className="badge">{t("roleAdmin")}</span> : <span className="text-fg-2">{t("roleUser")}</span>}</td>
                <td className="py-3 pr-4 text-right tabular-nums">{format.number(u._count.mediaItems)}</td>
                <td className="py-3 pr-4 text-right tabular-nums">{format.number(watched.get(u.id) ?? 0)}</td>
                <td className="whitespace-nowrap py-3 text-right text-fg-2">{format.dateTime(u.createdAt, { dateStyle: "medium" })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {recent.length > 0 && (
        <section className="surface p-5">
          <h2 className="t-h3">{t("recent")}</h2>
          <p className="t-small mb-2 mt-1 text-fg-3">{t("recentHint")}</p>
          <ul className="divide-y divide-line text-sm">
            {recent.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate">{m.title} {m.year && <span className="text-fg-3">({m.year})</span>}</span>
                <span className="shrink-0 text-fg-3">#{m.user.userNumber} {m.user.name} · {tt(m.type)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
