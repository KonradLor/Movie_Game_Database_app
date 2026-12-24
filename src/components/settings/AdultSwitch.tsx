"use client";

import { useOptimistic, useTransition } from "react";
import { useTranslations } from "next-intl";
import { setAdultPrefAction } from "@/lib/actions";

export default function AdultSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations("settings");
  const [on, setOn] = useOptimistic(initial);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-start gap-4">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="adult-label"
        aria-describedby="adult-hint"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setOn(!on);
            await setAdultPrefAction(!on);
          })
        }
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full border transition-colors ${on ? "border-accent bg-accent" : "border-fg-3 bg-surface-2"}`}
      >
        <span aria-hidden="true" className={`absolute top-1 h-[18px] w-[18px] rounded-full transition-[left] ${on ? "left-[24px] bg-on-accent" : "left-1 bg-fg-2"}`} />
      </button>
      <div>
        <p id="adult-label" className="font-semibold">{t("adultTitle")}</p>
        <p id="adult-hint" className="t-small mt-1 text-fg-2">{t(on ? "adultOn" : "adultOff")}</p>
      </div>
    </div>
  );
}
