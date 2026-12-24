"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { refreshDoneAction, refreshOneAction } from "@/lib/actions";
import Icon from "@/components/Icon";

// Po vieną įrašą, su matoma eiga ir galimybe sustabdyti.
export default function RefreshAll({ ids }: { ids: string[] }) {
  const t = useTranslations("settings");
  const [done, setDone] = useState(0);
  const [failed, setFailed] = useState(0);
  const [state, setState] = useState<"idle" | "running" | "finished">("idle");
  const stop = useRef(false);

  async function run() {
    stop.current = false;
    setDone(0);
    setFailed(0);
    setState("running");
    for (const id of ids) {
      if (stop.current) break;
      const ok = await refreshOneAction(id).catch(() => false);
      if (!ok) setFailed((n) => n + 1);
      setDone((n) => n + 1);
    }
    await refreshDoneAction().catch(() => {});
    setState("finished");
  }

  if (ids.length === 0) return <p className="t-small text-fg-2">{t("refreshNone")}</p>;
  return (
    <div>
      {state === "running" ? (
        <>
          <progress value={done} max={ids.length} aria-label={t("refreshTitle")} className="h-2 w-full accent-accent" />
          <div className="mt-2 flex items-center justify-between gap-4">
            <p className="t-small tabular-nums text-fg-2">{t("refreshProgress", { done, total: ids.length })}</p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (stop.current = true)}>{t("refreshStop")}</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={run}>
          <Icon name="refresh" /> {t("refreshButton", { count: ids.length })}
        </button>
      )}
      <p role="status" className="t-small mt-2 text-fg-2">
        {state === "finished" && t("refreshResult", { ok: done - failed, failed })}
      </p>
    </div>
  );
}
