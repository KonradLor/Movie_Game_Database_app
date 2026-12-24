"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import Icon from "./Icon";
import { useDismiss } from "./useDismiss";

function useSwitchLocale() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  // next-intl pasirinkimą įsimena NEXT_LOCALE slapuke. Filtrai adrese (?cat=...) išlieka.
  const switchTo = (next: string) => {
    if (next === locale) return;
    start(() => {
      router.replace(`${pathname}${window.location.search}`, { locale: next });
      router.refresh();
    });
  };
  return { locale, pending, switchTo };
}

// Viršutinės juostos jungiklis „LT ▾“ su pilnais kalbų pavadinimais.
export default function LanguageSwitcher() {
  const t = useTranslations("lang");
  const { locale, pending, switchTo } = useSwitchLocale();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, useCallback(() => setOpen(false), []));

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`${t("label")}: ${t(locale)}`}
        aria-expanded={open}
        className="btn btn-ghost px-3"
      >
        {locale.toUpperCase()}
        <Icon name="down" className="!h-3.5 !w-3.5" />
      </button>
      {open && (
        <div className="menu min-w-44">
          {routing.locales.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              disabled={pending}
              aria-current={l === locale ? "true" : undefined}
              onClick={() => {
                setOpen(false);
                switchTo(l);
              }}
              className="menu-item"
            >
              <span className="w-6 text-fg-3">{l.toUpperCase()}</span>
              {t(l)}
              {l === locale && <Icon name="check" className="ml-auto" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Tas pats pasirinkimas nustatymuose: visos kalbos matomos iškart.
export function LanguageSegment() {
  const t = useTranslations("lang");
  const { locale, pending, switchTo } = useSwitchLocale();
  return (
    <div className="seg" role="group" aria-label={t("label")}>
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          disabled={pending}
          aria-pressed={l === locale}
          onClick={() => switchTo(l)}
          className={`seg-item ${l === locale ? "on" : ""}`}
        >
          {t(l)}
        </button>
      ))}
    </div>
  );
}
