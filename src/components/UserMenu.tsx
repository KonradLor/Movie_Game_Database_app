"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { signOutAction } from "@/lib/auth-actions";
import Icon from "./Icon";
import { useDismiss } from "./useDismiss";

// Paskyros meniu: tik vietos ir atsijungimas. Tema keičiama vienoje vietoje -
// nustatymuose (FR-12, LD4 P-12).
export default function UserMenu({
  name,
  friendCode,
  isAdmin,
  newFeedback,
}: {
  name: string;
  friendCode: number | null;
  isAdmin: boolean;
  newFeedback: number;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${t("nav.account")}: ${name}`}
        className="btn btn-ghost gap-1.5 px-2"
      >
        <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-surface-2">
          <Icon name="user" className="!h-4 !w-4" />
        </span>
        {newFeedback > 0 && (
          <span className="count">
            {newFeedback}
            <span className="sr-only"> {t("nav.newFeedback")}</span>
          </span>
        )}
        <Icon name="down" className="!h-3.5 !w-3.5" />
      </button>

      {open && (
        <div className="menu w-64">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <p className="truncate text-sm font-semibold">{name}</p>
            {friendCode !== null && (
              <p className="t-caption text-fg-3">{t("settings.friendCode")} #{friendCode}</p>
            )}
          </div>
          <div className="py-1.5">
            <Link href="/nustatymai" className="menu-item" onClick={close}>
              <Icon name="gear" /> {t("settings.title")}
            </Link>
            <Link href="/atsiliepimai" className="menu-item" onClick={close}>
              <Icon name="message" /> {t("nav.feedback")}
            </Link>
            {isAdmin && (
              <Link href="/admin" className="menu-item" onClick={close}>
                <Icon name="shield" /> {t("feedbackAdmin.crumb")}
                {newFeedback > 0 && <span className="count ml-auto" aria-hidden="true">{newFeedback}</span>}
              </Link>
            )}
          </div>
          <form action={signOutAction} className="border-t border-line pt-1.5">
            <button type="submit" className="menu-item">
              <Icon name="logout" /> {t("nav.logout")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
