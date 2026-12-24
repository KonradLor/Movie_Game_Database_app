"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { MediaType } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/Icon";
import Poster from "@/components/Poster";
import type { Picked } from "./types";

interface Row {
  source: "tmdb" | "igdb";
  id: number;
  kind: "movie" | "tv" | null;
  title: string;
  year: number | null;
  poster: string | null;
}
type Status = "idle" | "loading" | "done" | "needKeys" | "error";

const MIN = 2;
const DELAY = 400; // rašant užklausa siunčiama tik stabtelėjus

// Paieška rašant (FR-03): ↑↓ pasirinkti, Enter pridėti, Esc uždaryti.
export default function TitleSearch({
  type,
  onPick,
}: {
  type: MediaType;
  onPick: (p: Picked) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const listId = useId();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const isGame = type === "GAME";
  const kind = type === "MOVIE" ? "movie" : type === "SERIES" ? "tv" : "";

  useEffect(() => {
    const query = q.trim();
    if (query.length < MIN) {
      setRows([]);
      setStatus("idle");
      return;
    }
    const ctrl = new AbortController();
    setStatus("loading");
    const timer = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ q: query, lang: locale });
        if (kind) p.set("kind", kind);
        const res = await fetch(`/api/${isGame ? "igdb" : "tmdb"}/search?${p}`, { signal: ctrl.signal });
        if (res.status === 403) return setStatus("needKeys");
        if (!res.ok) return setStatus("error");
        const { results = [] } = await res.json();
        setRows(
          results.slice(0, 12).map((r: Record<string, unknown>) =>
            isGame
              ? { source: "igdb", id: r.igdbId, kind: null, title: r.title, year: r.year, poster: r.poster }
              : { source: "tmdb", id: r.tmdbId, kind: r.tmdbType, title: r.title, year: r.year ? Number(r.year) : null, poster: r.poster }
          ) as Row[]
        );
        setActive(0);
        setStatus("done");
        setOpen(true);
      } catch {
        if (!ctrl.signal.aborted) setStatus("error");
      }
    }, DELAY);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, kind, isGame, locale]);

  // Pasirinktas rezultatas visada matomas slenkamame sąraše.
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      // Enter paieškos lauke niekada neišsiunčia visos formos.
      e.preventDefault();
      if (open && rows[active]) onPick({ ...rows[active], details: null });
    } else if (e.key === "Escape") {
      if (open) e.preventDefault();
      setOpen(false);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length) {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length);
    }
  }

  const typeLabel = (r: Row) =>
    r.kind === null ? t("type.GAME") : t(r.kind === "movie" ? "type.MOVIE" : "type.SERIES");
  const showList = open && status === "done" && rows.length > 0;

  return (
    <div
      ref={boxRef}
      className="relative"
      onBlur={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <label className="label" htmlFor={`${listId}-q`}>{t(isGame ? "form.searchGame" : "form.searchTitle")}</label>
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-4 top-3 h-5 w-5 text-fg-3" />
        <input
          id={`${listId}-q`}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => rows.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t(isGame ? "form.searchGamesPlaceholder" : "form.searchPlaceholder")}
          className="input pl-12"
        />
      </div>

      <div role="status" className="t-small mt-2 text-fg-2">
        {status === "idle" && <span className="text-fg-3">{t("form.searchHint")}</span>}
        {status === "loading" && t("home.loading")}
        {status === "done" && rows.length === 0 && t("form.noResults")}
        {status === "done" && rows.length > 0 && <span className="sr-only">{t("form.resultCount", { count: rows.length })}</span>}
        {status === "error" && <span className="error">{t("form.searchError")}</span>}
      </div>

      {status === "needKeys" && (
        <div className="surface-2 mt-2 p-4">
          <p className="t-small font-semibold">{t("search.needKeysTitle")}</p>
          <p className="t-small mt-1 text-fg-2">{t("search.needKeysBody")}</p>
          <Link href="/nustatymai?skirtukas=integracijos" className="btn btn-secondary btn-sm mt-3">{t("search.toSettings")}</Link>
        </div>
      )}

      {showList && (
        <div className="menu inset-x-0 top-[72px]">
          <ul id={listId} role="listbox" aria-label={t("form.results")} className="max-h-[384px] overflow-y-auto">
            {rows.map((r, i) => (
              <li
                key={`${r.kind}-${r.id}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onPointerMove={() => i !== active && setActive(i)}
                // pointerdown: kad laukas neprarastų fokuso anksčiau, nei suveiks click
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => onPick({ ...r, details: null })}
                className={`flex cursor-pointer items-center gap-3 rounded-lg p-2 ${i === active ? "bg-surface" : ""}`}
              >
                <Poster url={r.poster} title={r.title} className="w-10 shrink-0 !rounded" decorative />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="t-caption block font-normal text-fg-3">
                    {[typeLabel(r), r.year].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="t-caption border-t border-line px-2 pb-1 pt-2 font-normal text-fg-3">{t("form.searchKeys")}</p>
        </div>
      )}
    </div>
  );
}
