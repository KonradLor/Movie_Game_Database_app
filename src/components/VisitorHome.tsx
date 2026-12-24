import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { Link } from "@/i18n/navigation";
import { signInAction } from "@/lib/auth-actions";
import { ENROLL_URL } from "@/lib/links";
import { pickText } from "@/lib/locale";
import { publicName } from "@/lib/visibility";
import { SAMPLE_TILES } from "@/lib/samples";
import Icon, { type IconName } from "./Icon";
import MediaTile from "./MediaTile";
import Poster from "./Poster";
import VisibilityTag from "./VisibilityTag";

const FIRST = 6;
const STEP = 12;
const MAX = 120;

// Lankytojo pradžia (LD4 E-1): kas tai, kam to reikia ir gyvi „Visiems“ įrašai.
export default async function VisitorHome({ shown }: { shown?: string }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const format = await getFormatter();
  const take = Math.min(MAX, Math.max(FIRST, parseInt(shown ?? "", 10) || FIRST));

  // Tik „Visiems“. Išvardinti laukai: mintys, el. paštas ar draugo kodas į sąrašą nepatenka.
  const where = { visibility: "EVERYONE" } as const;
  const [items, total] = await Promise.all([
    db.mediaItem.findMany({
      where,
      orderBy: { activityAt: { sort: "desc", nulls: "last" } },
      take,
      select: {
        id: true, type: true, title: true, translations: true, year: true, durationMin: true,
        posterUrl: true, rating: true, status: true, visibility: true, activityAt: true,
        user: { select: { name: true } },
      },
    }),
    db.mediaItem.count({ where }),
  ]);
  const taken = new Set(items.map((i) => i.title));
  const samples = SAMPLE_TILES.filter((s) => !taken.has(s.title)).slice(0, Math.max(0, FIRST - items.length));
  const latest = items[0]?.activityAt;
  const hero = SAMPLE_TILES[0];

  const benefits: { icon: IconName; key: string }[] = [
    { icon: "search", key: "fast" },
    { icon: "lock", key: "privacy" },
    { icon: "users", key: "friends" },
  ];

  return (
    <main className="container-v2">
      <section className="grid-12 items-center py-8">
        <div className="col-span-12 lg:col-span-8">
          <p className="t-over !text-accent">{t("visitor.kicker")}</p>
          <h1 className="t-display mt-3 max-w-[720px] text-balance">
            {t.rich("visitor.title", { g: (c) => <span className="text-gradient">{c}</span> })}
          </h1>
          <p className="mt-4 max-w-[620px] text-fg-2">{t("visitor.lead")}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href={ENROLL_URL} className="btn btn-primary">{t("visitor.create")}</a>
            <form action={signInAction}>
              <button type="submit" className="btn btn-secondary">{t("visitor.haveAccount")}</button>
            </form>
            <span className="t-small max-w-[270px] text-fg-3 lg:ml-2">{t("visitor.free")}</span>
          </div>
        </div>
        <aside className="surface col-span-12 flex gap-4 p-4 lg:col-span-4" aria-label={t("visitor.exampleLabel")}>
          <Poster url={hero.posterUrl} title={pickText({ ...hero, description: null }, locale).title} className="w-[132px] shrink-0 self-start" eager decorative />
          <div className="min-w-0">
            <p className="t-over">{t("visitor.exampleLabel")}</p>
            <p className="t-h3 mt-1">{pickText({ ...hero, description: null }, locale).title}</p>
            <p className="t-small text-fg-3">
              {t(`type.${hero.type}`)} · {hero.year} · {hero.durationMin} {t("card.minutes")}
            </p>
            <p className="mt-2 text-star" aria-label={t("card.rating", { n: 5 })} role="img">★★★★★</p>
            <p className="t-small mt-2 text-fg-2">{t("visitor.exampleOpinion")}</p>
            <div className="mt-3"><VisibilityTag value="PUBLIC" /></div>
          </div>
        </aside>
      </section>

      <section className="grid-12 py-6">
        {benefits.map((b) => (
          <div key={b.key} className="surface col-span-12 p-5 md:col-span-4">
            <span className="ic !h-10 !w-10 bg-surface-2"><Icon name={b.icon} /></span>
            <h2 className="t-h3 mt-4">{t(`visitor.${b.key}Title`)}</h2>
            <p className="t-small mt-1 text-fg-2">{t(`visitor.${b.key}Text`)}</p>
          </div>
        ))}
      </section>

      <section className="py-6" id="visiems">
        <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="t-h2">{t(items.length ? "visitor.publicTitle" : "visitor.samplesTitle")}</h2>
          {latest && (
            <span className="t-caption inline-flex items-center gap-2 text-fg-3">
              <span className="dot text-live" />
              {t("visitor.updated", { ago: format.relativeTime(latest) })}
            </span>
          )}
          <p className="t-small text-fg-3 md:ml-auto">
            {t(items.length ? "visitor.publicHint" : "visitor.samplesHint")}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 lg:grid-cols-6 lg:gap-6">
          {items.map((i) => (
            <MediaTile key={i.id} item={i} author={publicName(i.user.name) ?? t("visitor.member")} />
          ))}
          {samples.map((s) => (
            <MediaTile key={s.id} item={s} sample />
          ))}
        </div>
        {total > items.length && take < MAX && (
          <div className="mt-7 text-center">
            <Link href={`/?rodyti=${items.length + STEP}`} scroll={false} className="btn btn-secondary">
              {t("home.showMore")}
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
