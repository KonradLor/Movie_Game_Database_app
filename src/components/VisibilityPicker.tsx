"use client";

import { useTranslations } from "next-intl";
import type { Visibility } from "@prisma/client";
import { DEFAULT_VISIBILITY, VISIBILITY_LEVELS } from "@/lib/visibility";
import Icon from "./Icon";
import { VISIBILITY_ICON } from "./VisibilityTag";

// Trys lygiai su sakiniu, kas įrašą matys (FR-05). Tikri radio: veikia rodyklės.
export default function VisibilityPicker({
  value,
  onChange,
}: {
  value: Visibility;
  onChange: (v: Visibility) => void;
}) {
  const t = useTranslations();
  // Senas UNLISTED veikia kaip „Tik man“, todėl taip ir rodomas.
  const current = value === "UNLISTED" ? "PRIVATE" : value;
  return (
    <div role="radiogroup" aria-label={t("form.visibilityTitle")} className="grid gap-3">
      {VISIBILITY_LEVELS.map((v) => (
        <label key={v} className="vis-option relative">
          <span className="ic"><Icon name={VISIBILITY_ICON[v]} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-[15px] font-semibold">
              {t(`visibility.${v}`)}
              {v === DEFAULT_VISIBILITY && (
                <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-medium text-fg-2">{t("form.default")}</span>
              )}
            </span>
            <span className="t-small block text-fg-2">{t(`visibilityHint.${v}`)}</span>
          </span>
          <input
            type="radio"
            name="visibility"
            value={v}
            checked={current === v}
            onChange={() => onChange(v)}
            className="absolute h-px w-px opacity-0"
          />
          <span className="radio" aria-hidden="true" />
        </label>
      ))}
    </div>
  );
}
