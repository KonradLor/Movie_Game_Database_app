import type { Metadata } from "next";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { MediaType } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { Link } from "@/i18n/navigation";
import { pickText } from "@/lib/locale";
import { pageTitleKey } from "@/lib/meta";
import { totalHoursOf, hoursByType } from "@/lib/stats";
import PageHead, { EmptyState } from "@/components/PageHead";
import SignInNeeded from "@/components/SignInNeeded";

const TYPES: MediaType[] = ["MOVIE", "SERIES", "ANIME", "DOCUMENTARY", "GAME"];

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("stats.title");

function Bars({ title, rows }: { title: string; rows: { label: React.ReactNode; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="surface p-5">
      <h2 className="t-h3 mb-4">{title}</h2>
      <dl className="grid gap-3">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-3 text-sm">
            <dt className="w-28 shrink-0 text-fg-2">{r.label}</dt>
            <dd className="flex flex-1 items-center gap-3">
              <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className="w-16 shrink-0 text-right tabular-nums">{r.text}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function StatsPage() {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations();
  const locale = await getLocale();
  const format = await getFormatter();

  const items = await db.mediaItem.findMany({ where: { status: "WATCHED", userId: user.id } });
  // Bendras laikas: filmams/serialams trukme*kartai, zaidimams zaista valandos.
  const hours = `${format.number(totalHoursOf(items))} ${t("stats.hoursUnit")}`;
  const rated = items.filter((i) => i.rating);
  const average = rated.length ? rated.reduce((s, i) => s + i.rating!, 0) / rated.length : null;
  const top = [...rated].sort((a, b) => b.rating! - a.rating!).slice(0, 8);

  return (
    <main className="container-v2">
      <PageHead title={t("stats.title")} lead={t("stats.lead")}>
        <div className="flex items-center gap-2">
          <span className="t-small text-fg-2">{t("actions.export")}:</span>
          <a href="/api/export?format=json" className="btn btn-secondary btn-sm">JSON</a>
          <a href="/api/export?format=csv" className="btn btn-secondary btn-sm">CSV</a>
        </div>
      </PageHead>

      {items.length === 0 ? (
        <EmptyState title={t("stats.empty")} text={t("stats.emptyText")}>
          <Link href="/prideti" className="btn btn-primary">{t("home.addFirst")}</Link>
        </EmptyState>
      ) : (
        <>
          <dl className="mb-6 grid gap-6 md:grid-cols-3">
            {[
              [t("stats.totalItems"), format.number(items.length)],
              [t("stats.totalHours"), hours],
              [t("stats.average"), average ? `${format.number(average, { maximumFractionDigits: 1 })} / 5` : "—"],
            ].map(([k, v]) => (
              <div key={k} className="surface p-5">
                <dt className="t-small text-fg-2">{k}</dt>
                <dd className="t-h1 mt-1">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-6 md:grid-cols-2">
            <Bars
              title={t("stats.byType")}
              rows={TYPES.map((ty) => {
                const n = items.filter((i) => i.type === ty).length;
                return { label: t(`type.${ty}`), value: n, text: format.number(n) };
              })}
            />
            <Bars
              title={t("stats.timeByType")}
              rows={TYPES.map((ty) => {
                const h = hoursByType(items, ty);
                return { label: t(`type.${ty}`), value: h, text: `${format.number(h)} ${t("stats.hoursUnit")}` };
              })}
            />
            <Bars
              title={t("stats.ratingDist")}
              rows={[5, 4, 3, 2, 1].map((r) => {
                const n = items.filter((i) => i.rating === r).length;
                return {
                  label: <span className="text-star" role="img" aria-label={t("card.rating", { n: r })}>{"★".repeat(r)}</span>,
                  value: n,
                  text: format.number(n),
                };
              })}
            />
            <section className="surface p-5">
              <h2 className="t-h3 mb-3">{t("stats.topRated")}</h2>
              {top.length === 0 ? (
                <p className="t-small text-fg-2">{t("stats.noRated")}</p>
              ) : (
                <ul className="divide-y divide-line text-sm">
                  {top.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                      <Link href={`/media/${i.id}`} className="min-w-0 truncate font-medium hover:underline">{pickText(i, locale).title}</Link>
                      <span className="shrink-0 font-semibold text-star">★ {i.rating}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
