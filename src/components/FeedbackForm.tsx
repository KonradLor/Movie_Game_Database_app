"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Icon, { type IconName } from "./Icon";

export const FEEDBACK_ICON: Record<string, IconName> = {
  BUG: "bug",
  IDEA: "bulb",
  FEATURE: "star",
  FEEDBACK: "heart",
  OTHER: "dots",
};
const MAX = 5000;

export default function FeedbackForm({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const [type, setType] = useState("BUG");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error" | "tooFast" | "empty">("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!message.trim()) return setStatus("empty");
    if (!e.currentTarget.reportValidity()) return;
    setStatus("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, message, email, locale }),
      });
      setStatus(res.ok ? "sent" : res.status === 429 ? "tooFast" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent")
    return (
      <div role="status" className="surface p-8 text-center">
        <span className="ic mx-auto bg-surface-2 !text-ok"><Icon name="check" /></span>
        <h2 className="t-h2 mt-4">{t("sent")}</h2>
        <p className="mt-2 text-fg-2">{email.trim() ? t("sentEmail", { email: email.trim() }) : t("sentText")}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setMessage("");
              setStatus("idle");
            }}
          >
            {t("sendAnother")}
          </button>
          <Link href="/" className="btn btn-primary">{t("toHome")}</Link>
        </div>
      </div>
    );

  const error = status === "error" || status === "tooFast" || status === "empty" ? status : null;
  return (
    <form onSubmit={submit} noValidate className="surface grid gap-6 p-6">
      <fieldset>
        <legend className="label">{t("type")}</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {Object.keys(FEEDBACK_ICON).map((ty) => (
            <label key={ty} className="type-card relative cursor-pointer">
              <input type="radio" name="type" value={ty} checked={type === ty} onChange={() => setType(ty)} className="absolute h-px w-px opacity-0" />
              <Icon name={FEEDBACK_ICON[ty]} /> {t(`type_${ty}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="message">{t("message")}</label>
        <textarea
          id="message"
          rows={6}
          required
          maxLength={MAX}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (error) setStatus("idle");
          }}
          placeholder={t("messagePlaceholder")}
          aria-describedby="message-count"
          aria-invalid={error === "empty"}
          className="input"
        />
        <p id="message-count" className="help text-right tabular-nums">{message.length} / {MAX}</p>
      </div>
      <div>
        <label className="label" htmlFor="email">
          {t("email")} <span className="font-normal text-fg-3">({t("emailOptional")})</span>
        </label>
        <input id="email" type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
      </div>
      {error && <p role="alert" className="error">{t(error)}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={status === "sending"} className="btn btn-primary">{t(status === "sending" ? "sending" : "submit")}</button>
        <span className="t-small text-fg-3">{t(signedIn ? "readerSignedIn" : "reader")}</span>
      </div>
    </form>
  );
}
