"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

// Paspaudžiamos žvaigždės vietoj skaičiaus lauko. Viduje - radio, todėl veikia rodyklės.
export default function StarInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const t = useTranslations("form");
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
      <input type="hidden" name="rating" value={value || ""} />
      <div role="radiogroup" aria-label={t("myRating")} className="flex" onPointerLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            onPointerEnter={() => setHover(n)}
            className={`relative cursor-pointer rounded px-0.5 text-[30px] leading-9 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${n <= shown ? "text-star" : "text-fg-3"}`}
          >
            <input
              type="radio"
              name="rating-stars"
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={t("ratingOf", { n })}
              className="absolute h-px w-px opacity-0"
            />
            <span aria-hidden="true">{n <= shown ? "★" : "☆"}</span>
          </label>
        ))}
      </div>
      <span className="t-small text-fg-2">{value ? t("ratingOf", { n: value }) : t("ratingNone")}</span>
      {value > 0 && (
        <button type="button" className="link text-sm" onClick={() => onChange(0)}>{t("ratingClear")}</button>
      )}
    </div>
  );
}
