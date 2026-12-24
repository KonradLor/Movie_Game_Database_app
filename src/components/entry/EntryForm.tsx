"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { MediaStatus, MediaType, Visibility } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { createEntryAction, updateEntryAction, type EntryState } from "@/lib/actions";
import { APP_LOCALES, toAppLocale, type AppLocale } from "@/lib/locale";
import { DEFAULT_VISIBILITY } from "@/lib/visibility";
import Icon from "@/components/Icon";
import MediaTile from "@/components/MediaTile";
import Poster from "@/components/Poster";
import VisibilityPicker from "@/components/VisibilityPicker";
import PosterField from "./PosterField";
import StarInput from "./StarInput";
import TitleSearch from "./TitleSearch";
import { TYPES, type EntryData, type Picked } from "./types";

const PLATFORMS = ["PC", "STEAM", "PLAYSTATION", "XBOX", "NINTENDO_SWITCH", "MOBILE", "OTHER"] as const;
const STATUSES: MediaStatus[] = ["WATCHED", "PLAYING", "WATCHLIST"];

function Step({ n, done, title, id, children }: { n: number; done?: boolean; title: string; id: string; children: React.ReactNode }) {
  return (
    <section className="surface p-6" aria-labelledby={id}>
      <h2 id={id} className="t-h3 mb-5 flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`grid h-7 w-7 place-items-center rounded-full text-sm ${done ? "bg-accent text-on-accent" : "border border-line bg-surface-2"}`}
        >
          {done ? <Icon name="check" className="h-4 w-4" /> : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// Viena forma pridėjimui ir redagavimui (LD4 E-4): trys žingsniai, gyva peržiūra ir
// vienas išsaugojimas. Iki „Išsaugoti įrašą“ duomenų bazėje niekas nepasikeičia.
export default function EntryForm({ entry }: { entry?: EntryData }) {
  const t = useTranslations();
  const locale = toAppLocale(useLocale());
  const isEdit = !!entry;
  const [state, submit, pending] = useActionState<EntryState, FormData>(
    isEdit ? updateEntryAction : createEntryAction,
    {}
  );

  const [type, setType] = useState<MediaType>(entry?.type ?? "MOVIE");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [manual, setManual] = useState(false);
  const [status, setStatus] = useState<MediaStatus>(entry?.status ?? "WATCHED");
  const [rating, setRating] = useState(entry?.rating ?? 0);
  const [visibility, setVisibility] = useState<Visibility>(entry?.visibility ?? DEFAULT_VISIBILITY);
  const [count, setCount] = useState<string | null>(entry ? String(entry.watchCount) : null);
  const [localError, setLocalError] = useState<"pick" | "title" | "load" | null>(null);

  // Rankinio įrašo ir redagavimo laukai, kuriuos rodo peržiūra
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(entry?.year?.toString() ?? "");
  const [duration, setDuration] = useState(entry?.durationMin?.toString() ?? "");
  const [poster, setPoster] = useState(entry?.posterUrl ?? "");

  // Redagavimas: trys kalbų versijos (FR-06). Senas įrašas be versijų - tekstas ta kalba,
  // kuria žmogus dabar skaito.
  const [lang, setLang] = useState<AppLocale>(locale);
  const [texts, setTexts] = useState(() => {
    const tr = entry?.translations ?? {};
    const has = Object.values(tr).some((x) => x?.title);
    return Object.fromEntries(
      APP_LOCALES.map((l) => [
        l,
        {
          title: tr[l]?.title ?? (!has && l === locale ? (entry?.title ?? "") : ""),
          description: tr[l]?.description ?? (!has && l === locale ? (entry?.description ?? "") : ""),
        },
      ])
    ) as Record<AppLocale, { title: string; description: string }>;
  });
  const fallback = (["en", ...APP_LOCALES] as AppLocale[]).find((l) => texts[l].title) ?? "en";

  const isGame = type === "GAME";
  const changeRef = useRef<HTMLButtonElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  // Pasirinkus kūrinį, atsiunčiama likusi informacija (trukmė, žanrai, kalbos).
  const pickKey = picked && `${picked.source}-${picked.kind}-${picked.id}`;
  useEffect(() => {
    if (!picked || picked.details) return;
    changeRef.current?.focus();
    const ctrl = new AbortController();
    const p = new URLSearchParams({ source: picked.source, id: String(picked.id), lang: locale });
    if (picked.kind) p.set("kind", picked.kind);
    fetch(`/api/media/preview?${p}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const d = await r.json();
        setPicked((cur) =>
          cur && cur.id === picked.id
            ? { ...cur, title: d.title, year: d.year ?? cur.year, poster: d.poster ?? cur.poster, details: d }
            : cur
        );
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setPicked(null);
        setLocalError("load");
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickKey, locale]);

  useEffect(() => {
    if (state.error || localError) errorRef.current?.scrollIntoView({ block: "center" });
  }, [state, localError]);

  function choose(p: Picked) {
    setLocalError(null);
    setPicked(p);
    // Filmo ir serialo rūšis nustato pats TMDB; „Anime“ ir „Dokumentika“ lieka, kaip pasirinkta.
    if (p.kind === "tv" && type === "MOVIE") setType("SERIES");
    if (p.kind === "movie" && type === "SERIES") setType("MOVIE");
  }
  function changeType(next: MediaType) {
    // Žaidimai imami iš kito šaltinio, todėl pasirinkimas nebegalioja.
    if (!isEdit && picked && (next === "GAME") !== isGame) setPicked(null);
    setType(next);
  }

  const titleMissing = isEdit ? !Object.values(texts).some((x) => x.title.trim()) : manual && !title.trim();
  // Pranešimas dingsta iškart, kai trūkstamas dalykas jau įvestas.
  const shownError =
    (localError === "title" && !titleMissing) || (localError === "pick" && (manual || picked)) ? null : localError;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isEdit && !manual && !picked) return setLocalError("pick");
    if (titleMissing) return setLocalError("title");
    if (picked && !picked.details) return; // dar kraunama
    setLocalError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(() => submit(fd));
  }

  const existingId = picked?.details?.existingId ?? null;
  const shownTitle = isEdit
    ? texts[locale].title || texts[fallback].title
    : (picked?.title ?? title) || t("form.previewTitle");
  const previewItem = {
    id: "preview",
    type,
    title: shownTitle,
    year: picked ? picked.year : Number(year) || null,
    durationMin: isGame ? null : picked ? (picked.details?.durationMin ?? null) : Number(duration) || null,
    posterUrl: picked ? picked.poster : poster || null,
    rating: rating || null,
    status,
    visibility,
  };
  const step1Done = isEdit || !!picked?.details || (manual && !!title.trim());
  const filled = picked?.details && [
    picked.poster && t("form.gotPoster"),
    picked.year && (picked.details.durationMin ? t("form.gotYearDuration") : t("form.year")),
    picked.details.locales.length > 0 &&
      t("form.gotDescription", { langs: picked.details.locales.map((l) => l.toUpperCase()).join(" / ") }),
    picked.details.genres.length > 0 && picked.details.genres.slice(0, 3).join(", "),
    picked.details.people && t(isGame ? "form.gotMakers" : "form.gotCast"),
  ].filter((x): x is string => !!x);

  const error = shownError
    ? t(`formError.${shownError}`)
    : state.error && !pending
      ? t(`formError.${state.error}`)
      : null;

  const yearDuration = (
    <div className="grid gap-4 md:grid-cols-2">
      <div>
        <label className="label" htmlFor="year">{t("form.year")}</label>
        <input id="year" name="year" type="number" min={1800} max={2200} value={year} onChange={(e) => setYear(e.target.value)} className="input" />
      </div>
      {!isGame && (
        <div>
          <label className="label" htmlFor="durationMin">{t("form.duration")}</label>
          <input id="durationMin" name="durationMin" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} className="input" />
        </div>
      )}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid-12 items-start">
      {isEdit && <input type="hidden" name="id" value={entry.id} />}
      <input type="hidden" name="type" value={type} />
      {!isEdit && <input type="hidden" name="source" value={picked ? picked.source : "manual"} />}
      {picked && <input type="hidden" name="sourceId" value={picked.id} />}
      {picked?.kind && <input type="hidden" name="tmdbKind" value={picked.kind} />}

      <div className="col-span-12 grid gap-6 lg:col-span-8">
        {/* ---------- 1. Ką pridedi? ---------- */}
        <Step n={1} done={step1Done} title={t(isEdit ? "form.step1Edit" : "form.step1")} id="zingsnis-1">
          <div role="group" aria-label={t("form.type")} className="mb-5 flex flex-wrap gap-2">
            {TYPES.map((ty) => {
              // TMDB įrašas netampa žaidimu, o IGDB žaidimas - filmu.
              const off = isEdit && !!entry.source && (ty === "GAME") !== (entry.type === "GAME");
              if (off) return null;
              return (
                <button key={ty} type="button" aria-pressed={type === ty} onClick={() => changeType(ty)} className={`chip ${type === ty ? "chip-active" : ""}`}>
                  {t(`type.${ty}`)}
                </button>
              );
            })}
          </div>

          {isEdit ? (
            <div className="grid gap-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="t-small text-fg-2" id="kalba">{t("form.editLanguage")}</span>
                <div className="seg" role="group" aria-labelledby="kalba">
                  {(["lt", "en", "de"] as AppLocale[]).map((l) => (
                    <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`seg-item !h-8 !px-3 ${lang === l ? "on-accent" : ""}`}>
                      {l.toUpperCase()}
                      <span className="sr-only"> {t(`lang.${l}`)}</span>
                    </button>
                  ))}
                </div>
              </div>
              {/* Visų kalbų reikšmės siunčiamos kartu; keičiasi tik matoma */}
              {APP_LOCALES.filter((l) => l !== lang).map((l) => (
                <div key={l} hidden>
                  <input type="hidden" name={`title_${l}`} value={texts[l].title} />
                  <input type="hidden" name={`description_${l}`} value={texts[l].description} />
                </div>
              ))}
              <div>
                <label className="label" htmlFor="title">{t("form.title")} ({lang.toUpperCase()})</label>
                <input
                  id="title"
                  name={`title_${lang}`}
                  value={texts[lang].title}
                  maxLength={500}
                  placeholder={texts[fallback].title}
                  onChange={(e) => setTexts((x) => ({ ...x, [lang]: { ...x[lang], title: e.target.value } }))}
                  className="input"
                />
              </div>
              <div>
                <label className="label" htmlFor="description">{t("form.description")} ({lang.toUpperCase()})</label>
                <textarea
                  id="description"
                  name={`description_${lang}`}
                  rows={4}
                  value={texts[lang].description}
                  onChange={(e) => setTexts((x) => ({ ...x, [lang]: { ...x[lang], description: e.target.value } }))}
                  className="input"
                />
                <p className="help">
                  {fallback !== lang && texts[fallback].title && `${t("form.otherVersion", { lang: fallback.toUpperCase(), title: texts[fallback].title })} `}
                  {t("form.languageHint")}
                </p>
              </div>
              <div>
                <label className="label" htmlFor="originalTitle">{t("form.originalTitle")}</label>
                <input id="originalTitle" name="originalTitle" defaultValue={entry.originalTitle ?? ""} maxLength={500} className="input" />
              </div>
              {yearDuration}
              <PosterField value={poster} onChange={setPoster} />
            </div>
          ) : picked ? (
            <>
              <div className="flex items-center gap-4 rounded-xl border border-accent bg-surface-2 p-3">
                <Poster url={picked.poster} title={picked.title} className="w-[72px] shrink-0" eager decorative />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{picked.title}</p>
                  <p className="t-small text-fg-3">
                    {[t(`type.${type}`), picked.year, picked.details?.durationMin && `${picked.details.durationMin} ${t("card.minutes")}`].filter(Boolean).join(" · ")}
                  </p>
                  <div role="status" className="mt-2 flex flex-wrap gap-2">
                    {filled ? (
                      filled.map((f) => (
                        <span key={f} className="badge badge-sq bg-surface"><Icon name="check" /> {f}</span>
                      ))
                    ) : (
                      <span className="t-small text-fg-2">{t("home.loading")}</span>
                    )}
                  </div>
                </div>
                <button ref={changeRef} type="button" className="btn btn-ghost" onClick={() => setPicked(null)}>{t("actions.change")}</button>
              </div>
              {existingId && (
                <p role="alert" className="surface-2 t-small mt-3 p-3">
                  {t("form.already")}{" "}
                  <Link href={`/media/${existingId}`} className="link">{t("form.openExisting")}</Link>
                </p>
              )}
              <p className="help">{t("form.filledFrom", { source: picked.source.toUpperCase() })}</p>
            </>
          ) : manual ? (
            <div className="grid gap-5">
              <div>
                <label className="label" htmlFor="m-title">{t("form.title")} <span className="text-danger" aria-hidden="true">*</span></label>
                <input id="m-title" name="title" required aria-required="true" autoFocus maxLength={500} value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
              </div>
              {yearDuration}
              <PosterField value={poster} onChange={setPoster} />
              <div>
                <label className="label" htmlFor="m-desc">{t("form.description")} <span className="text-fg-3">({t("form.optional")})</span></label>
                <textarea id="m-desc" name="description" rows={3} className="input" />
              </div>
              <p className="help !mt-0"><span className="text-danger">*</span> {t("form.requiredHint")}</p>
              <button type="button" className="link t-small justify-self-start" onClick={() => setManual(false)}>← {t("form.backToSearch")}</button>
            </div>
          ) : (
            <>
              <TitleSearch key={isGame ? "g" : "t"} type={type} onPick={choose} />
              <p className="t-small mt-4 text-fg-2">
                {t("form.notFound")}{" "}
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setLocalError(null);
                    setManual(true);
                  }}
                >
                  {t("form.enterManually")}
                </button>
              </p>
            </>
          )}
        </Step>

        {/* ---------- 2. Tavo įspūdžiai ---------- */}
        <Step n={2} title={t("form.step2")} id="zingsnis-2">
          <div className="flex flex-wrap gap-x-12 gap-y-5">
            <fieldset>
              <legend className="label">{t("form.status")}</legend>
              <div className="seg">
                {STATUSES.map((s) => (
                  <label key={s} className={`seg-item relative cursor-pointer ${status === s ? "on-accent" : ""}`}>
                    <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} className="absolute h-px w-px opacity-0" />
                    {t(`${isGame ? "statusGame" : "status"}.${s}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <span className="label">{t("form.myRating")}</span>
              <StarInput value={rating} onChange={setRating} />
            </div>
          </div>

          <div className="mt-5" id="mintys">
            <label className="label" htmlFor="opinion">
              {t("form.opinion")} <span className="font-normal text-fg-3">({t("form.optional")})</span>
            </label>
            <textarea id="opinion" name="opinion" rows={4} defaultValue={entry?.opinion ?? ""} placeholder={t("form.opinionPlaceholder")} className="input" />
          </div>

          <details className="dashed group mt-5" open={isEdit}>
            <summary className="flex items-center gap-2 px-4 py-3 text-sm font-medium">
              <Icon name="plus" className="h-4 w-4 transition-transform group-open:rotate-45" />
              {t("form.moreInfo")}
              <span className="font-normal text-fg-3">{t(isGame ? "form.moreInfoGame" : "form.moreInfoWatch")}</span>
            </summary>
            <div className="grid gap-4 border-t border-dashed border-line p-4 md:grid-cols-2">
              {isGame ? (
                <>
                  <div>
                    <label className="label" htmlFor="platform">{t("gameFields.platform")}</label>
                    <select id="platform" name="platform" defaultValue={entry?.platform ?? ""} className="input">
                      <option value="">—</option>
                      {PLATFORMS.map((p) => (
                        <option key={p} value={p}>{t(`platform.${p}`)}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-3 self-end pb-3 text-sm">
                    <input type="checkbox" name="platinum" defaultChecked={entry?.platinum} className="h-5 w-5 accent-accent" />
                    {t("gameFields.platinum")}
                  </label>
                  <div>
                    <label className="label" htmlFor="playedHours">{t("gameFields.playedHours")}</label>
                    <input id="playedHours" name="playedHours" type="number" step="0.5" min={0} defaultValue={entry?.playedHours ?? ""} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="beatenHours">{t("gameFields.beatenHours")}</label>
                    <input id="beatenHours" name="beatenHours" type="number" step="0.5" min={0} defaultValue={entry?.beatenHours ?? ""} className="input" />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="label" htmlFor="firstWatched">{t("form.firstWatched")}</label>
                    <input id="firstWatched" name="firstWatched" type="date" defaultValue={entry?.firstWatched} className="input" />
                  </div>
                  <div>
                    <label className="label" htmlFor="lastWatched">{t("form.lastWatched")}</label>
                    <input id="lastWatched" name="lastWatched" type="date" defaultValue={entry?.lastWatched} className="input" />
                  </div>
                </>
              )}
              <div>
                <label className="label" htmlFor="watchCount">{t(isGame ? "gameFields.timesCompleted" : "form.watchCount")}</label>
                <input id="watchCount" name="watchCount" type="number" min={0} value={count ?? (status === "WATCHED" ? "1" : "0")} onChange={(e) => setCount(e.target.value)} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="tags">{t("form.tags")}</label>
                <input id="tags" name="tags" defaultValue={entry?.tags} aria-describedby="tags-help" className="input" />
                <p id="tags-help" className="help">{t("form.tagsHint")}</p>
              </div>
            </div>
          </details>
        </Step>

        {/* ---------- 3. Kas matys šį įrašą? ---------- */}
        <Step n={3} title={t("form.visibilityTitle")} id="zingsnis-3">
          <VisibilityPicker value={visibility} onChange={setVisibility} />
        </Step>

        <div ref={errorRef}>
          {error && (
            <p role="alert" className="error mb-3">
              {error}{" "}
              {state.id && !shownError && <Link href={`/media/${state.id}`} className="link">{t("form.openExisting")}</Link>}
              {state.error === "needKeys" && !shownError && (
                <Link href="/nustatymai?skirtukas=integracijos" className="link">{t("search.toSettings")}</Link>
              )}
            </p>
          )}
          <div className="surface-2 flex flex-wrap items-center gap-3 p-4">
            <button type="submit" disabled={pending || !!existingId || (!!picked && !picked.details)} className="btn btn-primary">
              {t(pending ? "form.saving" : isEdit ? "form.saveChanges" : "form.saveEntry")}
            </button>
            <Link href={isEdit ? `/media/${entry.id}` : "/"} className="btn btn-ghost">{t("actions.cancel")}</Link>
            {!isEdit && <span className="t-small ml-auto text-fg-3">{t("form.changeLater")}</span>}
          </div>
        </div>
      </div>

      <aside className="surface col-span-12 p-5 lg:sticky lg:top-24 lg:col-span-4" aria-label={t("form.preview")}>
        <p className="t-over">{t("form.preview")}</p>
        <div className="mt-3 max-w-[200px]"><MediaTile item={previewItem} preview /></div>
        <p className="t-small mt-3 text-fg-3">{t("form.previewHint")}</p>
      </aside>
    </form>
  );
}
