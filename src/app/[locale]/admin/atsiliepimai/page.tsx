import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { FeedbackStatus, Prisma } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { FEEDBACK_STATUSES, FEEDBACK_TYPES } from "@/lib/feedback";
import { pageTitle, pageTitleKey } from "@/lib/meta";
import AdminNav from "@/components/AdminNav";
import FeedbackStatusControl, { FeedbackToast } from "@/components/FeedbackStatusControl";
import Icon, { type IconName } from "@/components/Icon";
import PageHead, { EmptyState } from "@/components/PageHead";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await getCurrentUser())?.isAdmin) return pageTitleKey("notFound.title");
  const t = await getTranslations("feedbackAdmin");
  return pageTitle(`${t("title")} · ${t("crumb")}`);
}

const TYPE_ICON: Record<string, IconName> = { BUG: "bug", IDEA: "bulb", FEATURE: "star", FEEDBACK: "heart", OTHER: "dots" };

interface Query {
  busena?: string; // NEW (numatyta) | READ | DONE | visos
  tipas?: string;
  q?: string;
  id?: string;
}

// Administratoriaus darbo vieta (FR-13, LD4 E-8): sąrašas kairėje, pasirinktas dešinėje.
export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<Query> }) {
  const me = await getCurrentUser();
  if (!me?.isAdmin) notFound();
  const t = await getTranslations("feedbackAdmin");
  const tf = await getTranslations("feedback");
  const tl = await getTranslations("lang");
  const format = await getFormatter();

  const sp = await searchParams;
  const all = sp.busena === "visos";
  const status: FeedbackStatus | null = all
    ? null
    : (FEEDBACK_STATUSES as readonly string[]).includes(sp.busena ?? "")
      ? (sp.busena as FeedbackStatus)
      : "NEW";
  const type = (FEEDBACK_TYPES as readonly string[]).includes(sp.tipas ?? "") ? sp.tipas! : null;
  const q = (sp.q ?? "").trim().slice(0, 100);

  const text: Prisma.FeedbackWhereInput = q
    ? { OR: (["message", "name", "email", "account"] as const).map((f) => ({ [f]: { contains: q, mode: "insensitive" } })) }
    : {};
  const byT = type ? { type } : {};
  const byS = status ? { status } : {};
  const [statusCounts, typeCounts, shown, total] = await Promise.all([
    db.feedback.groupBy({ by: ["status"], where: { ...text, ...byT }, _count: true }),
    db.feedback.groupBy({ by: ["type"], where: { ...text, ...byS }, _count: true }),
    db.feedback.findMany({ where: { ...text, ...byT, ...byS }, orderBy: { createdAt: "desc" }, take: 200 }),
    db.feedback.count(),
  ]);
  const countS = (s: FeedbackStatus | null) => statusCounts.filter((r) => !s || r.status === s).reduce((n, r) => n + r._count, 0);
  const countT = (x: string | null) => typeCounts.filter((r) => !x || r.type === x).reduce((n, r) => n + r._count, 0);

  const statusParam = all ? "visos" : status === "NEW" ? undefined : (status ?? undefined);
  const href = (p: Query) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries({ busena: statusParam, tipas: type ?? undefined, q: q || undefined, ...p })) if (v) s.set(k, v);
    return s.size ? `/admin/atsiliepimai?${s}` : "/admin/atsiliepimai";
  };
  const typeLabel = (x: string) => (x in TYPE_ICON ? tf(`type_${x}`) : x);
  const sender = (f: { name: string | null; account: string | null }) => f.name || f.account || t("anonymous");
  const selected = shown.find((f) => f.id === sp.id) ?? shown[0];

  return (
    <main className="container-v2">
      <PageHead title={t("title")} lead={t("intro")} crumbs={[{ label: t("crumb"), href: "/admin" }, { label: t("title") }]}>
        <AdminNav current="feedback" />
      </PageHead>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <nav className="seg" aria-label={t("statusFilter")}>
          {[...FEEDBACK_STATUSES, null].map((s) => (
            <Link
              key={s ?? "all"}
              href={href({ busena: s === null ? "visos" : s === "NEW" ? undefined : s })}
              aria-current={s === status ? "true" : undefined}
              className={`seg-item ${s === status ? "on" : ""}`}
            >
              {t(s ? `tab_${s}` : "allStatuses")} <span className="tabular-nums text-fg-3">{countS(s)}</span>
            </Link>
          ))}
        </nav>
        <form role="search" className="relative w-full max-w-[340px]">
          {statusParam && <input type="hidden" name="busena" value={statusParam} />}
          {type && <input type="hidden" name="tipas" value={type} />}
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-fg-3" />
          <input key={q} type="search" name="q" defaultValue={q} aria-label={t("search")} placeholder={t("search")} className="input pl-11" />
        </form>
      </div>
      <nav className="mb-6 flex flex-wrap gap-2" aria-label={t("typeFilter")}>
        {[null, ...FEEDBACK_TYPES].map((x) => {
          const n = countT(x);
          const on = x === type;
          return (
            <Link key={x ?? "all"} href={href({ tipas: x ?? undefined })} aria-current={on ? "true" : undefined} className={`chip ${on ? "chip-active" : n === 0 ? "chip-empty" : ""}`}>
              {x && <Icon name={TYPE_ICON[x]} />}
              {x ? typeLabel(x) : t("allTypes")} <span className="tabular-nums">{n}</span>
            </Link>
          );
        })}
      </nav>

      {!selected ? (
        <EmptyState
          title={t(total === 0 ? "empty" : status === "NEW" && !type && !q ? "emptyNew" : "emptyFilter")}
          text={status === "NEW" && !type && !q ? t("emptyNewText") : undefined}
        >
          {total > 0 && <Link href="/admin/atsiliepimai?busena=visos" className="btn btn-secondary">{t("showAll", { count: total })}</Link>}
        </EmptyState>
      ) : (
        <div className="grid-12 items-start">
          <ul className="surface col-span-12 divide-y divide-line overflow-hidden lg:col-span-7">
            {shown.map((f) => (
              <li key={f.id}>
                <Link
                  href={href({ id: f.id })}
                  scroll={false}
                  aria-current={f.id === selected.id ? "true" : undefined}
                  className={`flex gap-3 px-5 py-4 hover:bg-surface-2 ${f.id === selected.id ? "bg-surface-2 shadow-[inset_3px_0_0_var(--color-accent)]" : ""}`}
                >
                  <span className={`dot mt-2 ${f.status === "NEW" ? "text-accent" : "text-line"}`} role="img" aria-label={t(`status_${f.status}`)} />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 break-all font-semibold">{f.message.split("\n")[0]}</span>
                    <span className="t-small mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-3">
                      <span className="badge badge-sq"><Icon name={TYPE_ICON[f.type] ?? "dots"} /> {typeLabel(f.type)}</span>
                      <span className="text-fg-2">{sender(f)}</span>
                      {f.locale && <span className="uppercase">{f.locale}</span>}
                      <time dateTime={f.createdAt.toISOString()} title={format.dateTime(f.createdAt, { dateStyle: "medium", timeStyle: "short" })} className="ml-auto">
                        {format.relativeTime(f.createdAt)}
                      </time>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <section className="surface col-span-12 p-6 lg:sticky lg:top-24 lg:col-span-5" aria-label={t("selected")}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="badge badge-sq"><Icon name={TYPE_ICON[selected.type] ?? "dots"} /> {typeLabel(selected.type)}</span>
              <span className="t-small text-fg-3">{format.dateTime(selected.createdAt, { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            <p className="mt-4 whitespace-pre-wrap break-words">{selected.message}</p>
            <dl className="t-small mt-5 grid grid-cols-[96px_1fr] gap-y-2 border-t border-line pt-4">
              <dt className="text-fg-3">{t("from")}</dt>
              <dd className="break-words">
                {sender(selected)}
                {selected.name && selected.account && ` · ${t("account")}: ${selected.account}`}
              </dd>
              {selected.email && (
                <>
                  <dt className="text-fg-3">{tf("email")}</dt>
                  <dd className="break-all">{selected.email}</dd>
                </>
              )}
              {selected.locale && (
                <>
                  <dt className="text-fg-3">{tl("label")}</dt>
                  <dd>{["lt", "en", "de"].includes(selected.locale) ? tl(selected.locale) : selected.locale}</dd>
                </>
              )}
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <FeedbackStatusControl key={selected.id} id={selected.id} status={selected.status} />
              {selected.email && (
                <a href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(t("replySubject"))}`} className="btn btn-secondary">
                  <Icon name="mail" /> {t("reply")}
                </a>
              )}
            </div>
          </section>
        </div>
      )}
      <FeedbackToast />
    </main>
  );
}
