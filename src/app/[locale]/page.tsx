import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { MediaType } from "@prisma/client";
import { db } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { fold } from "@/lib/activity";
import { pageTitle } from "@/lib/meta";
import type { MediaTranslations } from "@/lib/locale";
import HomeAside from "@/components/HomeAside";
import Icon from "@/components/Icon";
import MediaTile from "@/components/MediaTile";
import PageHead, { EmptyState } from "@/components/PageHead";
import SearchBar from "@/components/SearchBar";
import VisitorHome from "@/components/VisitorHome";

const PAGE = 24; // pirmas vaizdas (NFR-05)
const CATS: { key: string; value: MediaType | "" }[] = [
  { key: "all", value: "" },
  { key: "movies", value: "MOVIE" },
  { key: "series", value: "SERIES" },
  { key: "anime", value: "ANIME" },
  { key: "documentaries", value: "DOCUMENTARY" },
  { key: "games", value: "GAME" },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return pageTitle((await getCurrentUser()) ? t("home.title") : t("nav.home"));
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; q?: string; rodyti?: string }>;
}) {
  const { cat = "", q = "", rodyti } = await searchParams;
  const user = await getCurrentUser();
  if (!user) return <VisitorHome shown={rodyti} />;

  const t = await getTranslations();

  // Lengvas viso dienoraščio sąrašas: iš jo skaičiai prie filtrų ir paieška visomis
  // kalbomis, be lietuviškų raidžių irgi („zaislu“ randa „Žaislų istorija“).
  const all = await db.mediaItem.findMany({
    where: { userId: user.id, status: { not: "WATCHLIST" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, type: true, title: true, originalTitle: true, translations: true },
  });
  const needle = fold(q.trim());
  const found = needle
    ? all.filter((i) =>
        [
          i.title,
          i.originalTitle,
          ...Object.values((i.translations ?? {}) as MediaTranslations).map((x) => x?.title),
        ].some((s) => s && fold(s).includes(needle))
      )
    : all;
  const active = CATS.some((c) => c.value === cat) ? cat : "";
  const count = (v: string) => (v ? found.filter((i) => i.type === v).length : found.length);
  const list = active ? found.filter((i) => i.type === active) : found;
  const take = Math.max(PAGE, parseInt(rodyti ?? "", 10) || PAGE);
  const ids = list.slice(0, take).map((i) => i.id);
  const rows = await db.mediaItem.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = ids.flatMap((id) => byId.get(id) ?? []);

  const href = (p: { cat?: string; q?: string; rodyti?: number }) => {
    const s = new URLSearchParams();
    if (p.cat) s.set("cat", p.cat);
    if (p.q) s.set("q", p.q);
    if (p.rodyti) s.set("rodyti", String(p.rodyti));
    return s.size ? `/?${s}` : "/";
  };

  return (
    <main className="container-v2">
      <PageHead title={t("home.title")} lead={t("home.lead", { count: all.length })}>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-4">
          <SearchBar key={`${active}|${q}`} initialQ={q} cat={active} />
          {all.length > 0 && (
            // prefetch išjungtas: kiekvienas paspaudimas turi parinkti naują įrašą
            <Link href="/atsitiktinis" prefetch={false} className="btn btn-secondary h-11">
              <Icon name="dice" /> {t("home.random")}
            </Link>
          )}
        </div>
      </PageHead>

      <nav aria-label={t("home.filters")} className="mb-7 flex flex-wrap gap-2">
        {CATS.map((c) => {
          const n = count(c.value);
          const on = active === c.value;
          return (
            <Link
              key={c.key}
              href={href({ cat: c.value, q })}
              aria-current={on ? "true" : undefined}
              className={`chip ${on ? "chip-active" : n === 0 ? "chip-empty" : ""}`}
            >
              {t(`nav.${c.key}`)} <span className={`tabular-nums ${on ? "" : "text-fg-3"}`}>{n}</span>
            </Link>
          );
        })}
      </nav>

      <div className="grid-12">
        <div className="col-span-12 lg:col-span-9">
          {items.length > 0 ? (
            <>
              <h2 className="sr-only">{t("home.entries")}</h2>
              <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-x-6">
                {items.map((i) => (
                  <MediaTile key={i.id} item={i} />
                ))}
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-sm text-fg-2">
                <span role="status">{t("home.showing", { shown: items.length, total: list.length })}</span>
                {items.length < list.length && (
                  <Link href={href({ cat: active, q, rodyti: take + PAGE })} scroll={false} className="btn btn-secondary btn-sm">
                    {t("home.showMore")}
                  </Link>
                )}
              </div>
            </>
          ) : all.length === 0 ? (
            <EmptyState title={t("home.emptyTitle")} text={t("home.emptyText")}>
              <Link href="/prideti" className="btn btn-primary"><Icon name="plus" /> {t("home.addFirst")}</Link>
            </EmptyState>
          ) : (
            <EmptyState
              title={q ? t("home.nothingFound", { q }) : t("home.emptyCategory")}
              text={q ? t("home.nothingFoundHint") : undefined}
            >
              <Link href="/" className="btn btn-secondary">{t("home.showAll")}</Link>
              <Link href="/prideti" className="btn btn-primary"><Icon name="plus" /> {t("actions.add")}</Link>
            </EmptyState>
          )}
        </div>
        <HomeAside userId={user.id} />
      </div>
    </main>
  );
}
