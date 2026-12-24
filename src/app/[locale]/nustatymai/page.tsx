import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { clearApiKeysAction, saveApiKeysAction } from "@/lib/actions";
import { ownKeysRequired, resolveTmdb, resolveTwitch, SHARED_KEY_LIMIT } from "@/lib/api-keys";
import { getCurrentUser, type CurrentUser } from "@/lib/current-user";
import { ACCOUNT_URL } from "@/lib/links";
import { pageTitle } from "@/lib/meta";
import { totalHoursOf } from "@/lib/stats";
import { THEME_COOKIE, toTheme } from "@/lib/theme";
import ConfirmButton from "@/components/ConfirmButton";
import CopyButton from "@/components/CopyButton";
import Icon, { type IconName } from "@/components/Icon";
import { LanguageSegment } from "@/components/LanguageSwitcher";
import PageHead from "@/components/PageHead";
import AdultSwitch from "@/components/settings/AdultSwitch";
import RefreshAll from "@/components/settings/RefreshAll";
import ThemePicker from "@/components/settings/ThemePicker";
import SignInNeeded from "@/components/SignInNeeded";

// Nustatymai pagal paskirtį (FR-12, LD4 E-6). Skirtukas adrese: nuoroda veda tiesiai į vietą.
const TABS: { id: string; icon: IconName }[] = [
  { id: "paskyra", icon: "user" },
  { id: "isvaizda", icon: "eye" },
  { id: "turinys", icon: "filter" },
  { id: "integracijos", icon: "plug" },
];
type Props = { searchParams: Promise<{ skirtukas?: string }> };
const toTab = (v?: string) => (TABS.some((x) => x.id === v) ? v! : "paskyra");

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = await getTranslations("settings");
  return pageTitle(`${t(`tab_${toTab((await searchParams).skirtukas)}`)} · ${t("title")}`);
}

export default async function SettingsPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) return <SignInNeeded />;
  const t = await getTranslations("settings");
  const tab = toTab((await searchParams).skirtukas);

  return (
    <main className="container-v2">
      <PageHead title={t("title")} lead={t("lead")} />
      <div className="grid-12 items-start">
        <nav aria-label={t("groups")} className="surface col-span-12 grid gap-1 p-2 md:col-span-3">
          {TABS.map((x) => (
            <Link
              key={x.id}
              href={`/nustatymai?skirtukas=${x.id}`}
              aria-current={x.id === tab ? "page" : undefined}
              className={`flex items-start gap-3 rounded-lg px-3 py-2.5 ${x.id === tab ? "bg-surface-2" : "text-fg-2 hover:text-fg"}`}
            >
              <Icon name={x.icon} className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${x.id === tab ? "text-accent" : ""}`} />
              <span>
                <span className="block text-sm font-semibold">{t(`tab_${x.id}`)}</span>
                <span className="t-caption block font-normal text-fg-3">{t(`tabHint_${x.id}`)}</span>
              </span>
            </Link>
          ))}
        </nav>
        <div className="col-span-12 grid gap-6 md:col-span-9">
          {tab === "paskyra" && <Account user={user} />}
          {tab === "isvaizda" && <Appearance />}
          {tab === "turinys" && <Content user={user} />}
          {tab === "integracijos" && <Integrations user={user} />}
        </div>
      </div>
    </main>
  );
}

async function Account({ user }: { user: CurrentUser }) {
  const t = await getTranslations("settings");
  const ts = await getTranslations("stats");
  const format = await getFormatter();
  const watched = await db.mediaItem.findMany({
    where: { userId: user.id, status: "WATCHED" },
    select: { type: true, durationMin: true, watchCount: true, playedHours: true },
  });
  const manage = <a href={ACCOUNT_URL} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">{t("changeAuthentik")} ↗</a>;
  const rows: { label: string; value: React.ReactNode; hint?: string; action?: React.ReactNode }[] = [
    {
      label: t("name"),
      value: (
        <>
          {user.name || "—"} {user.isAdmin && <span className="badge ml-2">{t("admin")}</span>}
        </>
      ),
      hint: t("nameHint"),
      action: manage,
    },
    { label: t("email"), value: user.email || "—", hint: t("emailHint") },
    { label: t("friendCode"), value: `#${user.userNumber}`, hint: t("friendCodeHint"), action: <CopyButton text={`#${user.userNumber}`} /> },
    {
      label: t("totalTime"),
      value: `${format.number(totalHoursOf(watched))} ${ts("hoursUnit")}`,
      action: <Link href="/statistika" className="link text-sm">{ts("title")} →</Link>,
    },
  ];
  return (
    <section className="surface p-6">
      <h2 className="t-h2">{t("tab_paskyra")}</h2>
      <dl className="mt-3 divide-y divide-line">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4">
            <dt className="w-40 shrink-0 text-sm text-fg-2">{r.label}</dt>
            <dd className="min-w-0 flex-1">
              <span className="break-words font-semibold">{r.value}</span>
              {r.hint && <span className="t-small block text-fg-3">{r.hint}</span>}
            </dd>
            {r.action && <dd>{r.action}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

async function Appearance() {
  const t = await getTranslations("settings");
  const theme = toTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <>
      <section className="surface p-6">
        <h2 className="t-h2">{t("themeTitle")}</h2>
        <p className="t-small mb-5 mt-1 text-fg-2">{t("themeHint")}</p>
        <ThemePicker initial={theme} />
      </section>
      <section className="surface p-6">
        <h2 className="t-h2">{t("languageTitle")}</h2>
        <p className="t-small mb-4 mt-1 text-fg-2">{t("languageHint")}</p>
        <LanguageSegment />
      </section>
    </>
  );
}

async function Content({ user }: { user: CurrentUser }) {
  const t = await getTranslations("settings");
  const items = await db.mediaItem.findMany({
    where: { userId: user.id, OR: [{ tmdbId: { not: null } }, { igdbId: { not: null } }] },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <>
      <section className="surface p-6">
        <h2 className="t-h2 mb-4">{t("searchTitle")}</h2>
        <AdultSwitch initial={user.allowAdult} />
      </section>
      <section className="surface p-6">
        <h2 className="t-h2">{t("refreshTitle")}</h2>
        <p className="t-small mt-1 text-fg-2">{t("refreshHint")}</p>
        <p className="t-small mb-4 mt-2 text-fg-2">{t("refreshWarning")}</p>
        <RefreshAll ids={items.map((i) => i.id)} />
      </section>
    </>
  );
}

async function Integrations({ user }: { user: CurrentUser }) {
  const t = await getTranslations("settings");
  const required = ownKeysRequired(user.userNumber);
  const services = [
    {
      id: "tmdb",
      title: t("tmdbTitle"),
      r: resolveTmdb(user),
      hasAny: !!(user.tmdbReadToken || user.tmdbApiKey),
      url: "https://www.themoviedb.org/settings/api",
      fields: [{ name: "tmdbReadToken", label: "Read Access Token (v4)" }],
    },
    {
      id: "igdb",
      title: t("igdbTitle"),
      r: resolveTwitch(user),
      hasAny: !!(user.twitchClientId || user.twitchClientSecret),
      url: "https://dev.twitch.tv/console/apps",
      fields: [
        { name: "twitchClientId", label: "Client ID" },
        { name: "twitchClientSecret", label: "Client Secret" },
      ],
    },
  ];
  return (
    <>
      <p className="text-fg-2">
        {t(required ? "keysRequired" : "keysShared", { limit: SHARED_KEY_LIMIT, number: user.userNumber })}
      </p>
      {services.map((s) => {
        const status = t(s.r.usingOwn ? "statusOwn" : s.r.canSearch ? "statusShared" : required ? "statusMissing" : "statusOff");
        return (
          <section key={s.id} className="surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="t-h3">{s.title}</h2>
              <span className={`inline-flex items-center gap-2 text-sm font-medium ${s.r.canSearch ? "text-ok" : "text-danger"}`}>
                <span className="dot" /> {status}
              </span>
            </div>
            <details className="group mt-4" open={!s.r.canSearch && required}>
              <summary className="link inline-flex text-sm">{s.r.usingOwn ? t("replaceKey") : `+ ${t("useOwnKey")}`}</summary>
              <form action={saveApiKeysAction} className="mt-4 grid max-w-xl gap-4">
                {s.fields.map((f) => (
                  <div key={f.name}>
                    <label className="label" htmlFor={f.name}>{f.label}</label>
                    <input id={f.name} name={f.name} type="password" autoComplete="off" required className="input" />
                  </div>
                ))}
                <p className="help !mt-0">
                  {t("keyHint")}{" "}
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="link">{t("whereKey")} ↗</a>
                </p>
                <div><button type="submit" className="btn btn-primary">{t("saveKey")}</button></div>
              </form>
            </details>
            {s.hasAny && (
              <div className="mt-4 border-t border-line pt-4">
                <ConfirmButton
                  action={clearApiKeysAction}
                  fields={{ service: s.id }}
                  title={t("removeKeyTitle", { service: s.id.toUpperCase() })}
                  text={t(required ? "removeKeyRequired" : "removeKeyShared", { service: s.id.toUpperCase() })}
                  confirmLabel={t("removeKey")}
                  className="btn btn-danger btn-sm"
                >
                  <Icon name="trash" /> {t("removeKey")}
                </ConfirmButton>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
