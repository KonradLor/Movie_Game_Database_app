"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "./Icon";

export default function CopyButton({ text }: { text: string }) {
  const t = useTranslations("actions");
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2500);
        } catch {
          // Naršyklė neleido - kodas ir taip matomas greta, jį galima pažymėti ranka.
        }
      }}
    >
      <Icon name={done ? "check" : "copy"} />
      <span role="status">{t(done ? "copied" : "copy")}</span>
    </button>
  );
}
