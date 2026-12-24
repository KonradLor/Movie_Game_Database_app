"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import type { FeedbackStatus } from "@prisma/client";
import { setFeedbackStatusAction } from "@/lib/feedback-actions";
import Icon from "./Icon";

const EVENT = "feedback-status";
const STATUSES: FeedbackStatus[] = ["NEW", "READ", "DONE"];
interface Change {
  id: string;
  from: FeedbackStatus;
  to: FeedbackStatus;
}

async function setStatus(id: string, status: FeedbackStatus) {
  const fd = new FormData();
  fd.set("id", id);
  fd.set("status", status);
  await setFeedbackStatusAction(fd);
}

// Būsenos jungiklis ir pagrindinis veiksmas pasirinktam atsiliepimui.
export default function FeedbackStatusControl({ id, status }: { id: string; status: FeedbackStatus }) {
  const t = useTranslations("feedbackAdmin");
  const [pending, start] = useTransition();
  const change = (to: FeedbackStatus) =>
    to !== status &&
    start(async () => {
      await setStatus(id, to);
      window.dispatchEvent(new CustomEvent<Change>(EVENT, { detail: { id, from: status, to } }));
    });
  return (
    <>
      <div className="seg" role="group" aria-label={t("statusLabel")}>
        {STATUSES.map((s) => (
          <button key={s} type="button" disabled={pending} aria-pressed={s === status} onClick={() => change(s)} className={`seg-item ${s === status ? "on" : ""}`}>
            {t(`status_${s}`)}
          </button>
        ))}
      </div>
      {status !== "DONE" && (
        <button type="button" disabled={pending} onClick={() => change("DONE")} className="btn btn-primary">
          <Icon name="check" /> {t("markDone")}
        </button>
      )}
    </>
  );
}

// Pranešimas su „Atšaukti“ (8 s). Atskirai nuo jungiklio, nes pakeistas atsiliepimas iš
// sąrašo dingsta ir jo vietoje jau rodomas kitas.
export function FeedbackToast() {
  const t = useTranslations("feedbackAdmin");
  const [last, setLast] = useState<Change | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const on = (e: Event) => setLast((e as CustomEvent<Change>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), 8000);
    return () => clearTimeout(timer);
  }, [last]);

  return (
    <div role="status">
      {last && (
        <div className="toast">
          <Icon name="check" /> {t("changed", { status: t(`status_${last.to}`) })}
          <button
            type="button"
            disabled={pending}
            className="link ml-2"
            onClick={() =>
              start(async () => {
                await setStatus(last.id, last.from);
                setLast(null);
              })
            }
          >
            {t("undo")}
          </button>
        </div>
      )}
    </div>
  );
}
