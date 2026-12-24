"use client";

import { startTransition, useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { sendRecommendationAction, type SocialState } from "@/lib/social-actions";
import Dialog from "./Dialog";
import Icon from "./Icon";

const MAX = 200;

// „Rekomenduoti draugui“ matomas visada (LD4 E-3): jei draugų nėra ar įrašas „Tik man“,
// langas paaiškina, ką daryti, užuot mygtukui tyliai dingus.
export default function RecommendButton({
  mediaId,
  title,
  shareable,
  friends,
}: {
  mediaId: string;
  title: string;
  shareable: boolean;
  friends: { id: string; label: string }[];
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [state, send, pending] = useActionState<SocialState, FormData>(sendRecommendationAction, {});
  const [touched, setTouched] = useState(false); // slepia seną atsakymą vėl atidarius langą

  const showResult = touched && !pending;

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => {
          setTouched(false);
          setOpen(true);
        }}
      >
        <Icon name="mail" /> {t("rec.recommend")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("rec.dialogTitle", { title })}>
        {!shareable ? (
          <>
            <p className="t-small mt-2 text-fg-2">{t("rec.notPublicHint")}</p>
            <div className="mt-6 flex justify-end">
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{t("actions.close")}</button>
            </div>
          </>
        ) : friends.length === 0 ? (
          <>
            <p className="t-small mt-2 text-fg-2">{t("rec.noFriends")}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>{t("actions.close")}</button>
              <Link href="/draugai" className="btn btn-primary">{t("rec.inviteFriend")}</Link>
            </div>
          </>
        ) : showResult && state.ok ? (
          <>
            <p role="status" className="t-small mt-3 flex items-center gap-2 text-fg">
              <Icon name="check" className="h-5 w-5 text-ok" /> {t("rec.sent")}
            </p>
            <div className="mt-6 flex justify-end">
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{t("actions.close")}</button>
            </div>
          </>
        ) : (
          <form
            className="mt-4 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              setTouched(true);
              startTransition(() => send(fd));
            }}
          >
            <input type="hidden" name="mediaId" value={mediaId} />
            <div>
              <label className="label" htmlFor="rec-to">{t("rec.toFriend")}</label>
              <select id="rec-to" name="toId" className="input">
                {friends.map((f) => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="rec-msg">
                {t("rec.message")} <span className="text-fg-3">({t("form.optional")})</span>
              </label>
              <textarea
                id="rec-msg"
                name="message"
                rows={3}
                maxLength={MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t("rec.messagePlaceholder")}
                aria-describedby="rec-count"
                className="input"
              />
              <p id="rec-count" className="help text-right tabular-nums">{message.length} / {MAX}</p>
            </div>
            {showResult && state.error && <p role="alert" className="error">{t("rec.error")}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>{t("actions.cancel")}</button>
              <button type="submit" disabled={pending} className="btn btn-primary">{t("rec.send")}</button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
