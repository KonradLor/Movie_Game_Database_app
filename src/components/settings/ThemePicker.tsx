"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { THEMES, THEME_COOKIE, THEME_PREVIEW, type Theme } from "@/lib/theme";
import Icon from "@/components/Icon";

// Penkios peržiūros, kiekviena savo temos spalvomis. Pritaikoma iškart (LD4 E-6).
export default function ThemePicker({ initial }: { initial: Theme }) {
  const t = useTranslations("theme");
  const [theme, setTheme] = useState<Theme>(initial);
  const [toast, setToast] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(false), 4000);
    return () => clearTimeout(timer);
  }, [toast, theme]);

  function pick(next: Theme) {
    setTheme(next);
    setToast(true);
    if (next === "default") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = next;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <>
      <div role="radiogroup" aria-label={t("label")} className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {THEMES.map((name) => {
          const c = THEME_PREVIEW[name];
          return (
            <label key={name} className="type-card relative !block cursor-pointer !p-3">
              <input type="radio" name="theme" value={name} checked={theme === name} onChange={() => pick(name)} className="absolute h-px w-px opacity-0" />
              <span aria-hidden="true" className="block rounded-lg p-3" style={{ background: c.bg, border: `1px solid ${c.line}` }}>
                <span className="block h-2 w-10 rounded-full" style={{ background: `linear-gradient(100deg, ${c.a}, ${c.b})` }} />
                <span className="mt-3 block rounded-md p-2" style={{ background: c.surface, border: `1px solid ${c.line}` }}>
                  <span className="block h-6 rounded" style={{ background: c.surface2 }} />
                  <span className="mt-2 block h-3 w-3/5 rounded-full" style={{ background: c.a }} />
                </span>
              </span>
              <span className="mt-3 flex items-center justify-between gap-2 text-sm font-semibold">
                {t(name)}
                {theme === name && <Icon name="check" className="!text-accent" />}
              </span>
            </label>
          );
        })}
      </div>
      <div role="status">
        {toast && (
          <p className="toast"><Icon name="check" /> {t("changed", { name: t(theme) })}</p>
        )}
      </div>
    </>
  );
}
