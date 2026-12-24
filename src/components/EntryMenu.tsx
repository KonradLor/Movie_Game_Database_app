"use client";

import { useActionState, useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  deleteMedia,
  markWatchedAction,
  refreshMediaAction,
  startPlayingAction,
  type ActionState,
} from "@/lib/actions";
import ConfirmButton from "./ConfirmButton";
import Icon from "./Icon";
import { useDismiss } from "./useDismiss";

// „Daugiau ▾“: retesni veiksmai. Trynimas atskirtas brūkšniu ir visada klausia (FR-07).
export default function EntryMenu({
  id,
  title,
  source,
  alt,
}: {
  id: string;
  title: string;
  source: "TMDB" | "IGDB" | null;
  alt: { action: "start" | "watched"; label: string } | null; // antrasis būsenos veiksmas
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [state, refresh, pending] = useActionState<ActionState, FormData>(refreshMediaAction, {});
  // Kol atidarytas trynimo langas, meniu neuždarom (kitaip dingtų ir pats langas).
  useDismiss(ref, open, useCallback(() => {
    if (!document.querySelector("dialog[open]")) setOpen(false);
  }, []));

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t("actions.more")} <Icon name="down" className="!h-3.5 !w-3.5" />
      </button>
      {open && (
        <div className="menu left-0 right-auto w-80">
          {alt && (
            <form action={alt.action === "start" ? startPlayingAction : markWatchedAction} onSubmit={() => setTimeout(() => setOpen(false))}>
              <input type="hidden" name="id" value={id} />
              <button type="submit" className="menu-item">
                <Icon name={alt.action === "start" ? "play" : "check"} /> {alt.label}
              </button>
            </form>
          )}
          {source && (
            <form action={refresh}>
              <input type="hidden" name="id" value={id} />
              <button type="submit" disabled={pending} className="menu-item items-start">
                <Icon name="refresh" className={pending ? "animate-spin" : undefined} />
                <span>
                  {t("actions.refreshFrom", { source })}
                  <span className="t-caption block font-normal text-fg-3">
                    {pending ? t("home.loading") : t("detail.refreshHint")}
                  </span>
                </span>
              </button>
            </form>
          )}
          {!pending && state.ok && <p role="status" className="t-small px-3 py-1 text-ok">{t("detail.refreshed")}</p>}
          {!pending && state.error && <p role="alert" className="error px-3 py-1">{t(`formError.${state.error}`)}</p>}
          <div className="mt-1.5 border-t border-line pt-1.5">
            <ConfirmButton
              action={deleteMedia}
              fields={{ id }}
              title={t("detail.deleteTitle", { title })}
              text={t("detail.deleteText")}
              confirmLabel={t("actions.delete")}
              className="menu-item danger"
            >
              <Icon name="trash" /> {t("detail.deleteEntry")}
            </ConfirmButton>
          </div>
        </div>
      )}
    </div>
  );
}
