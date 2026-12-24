"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { sendFriendRequestAction, type SocialState } from "@/lib/social-actions";

// Draugo pridejimas pagal koda (#userNumber). Naudoja useActionState atsiliepimui.
export default function AddFriendForm() {
  const t = useTranslations("friends");
  const [state, action, pending] = useActionState<SocialState, FormData>(sendFriendRequestAction, {});

  return (
    <form action={action}>
      <label className="label" htmlFor="friend-code">{t("codeLabel")}</label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-3">#</span>
          <input id="friend-code" name="userNumber" type="text" inputMode="numeric" placeholder="123" autoComplete="off" className="input pl-8" />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary h-11">{t("sendRequest")}</button>
      </div>
      {!pending && state.error && <p role="alert" className="error mt-2">{t(`err_${state.error}`)}</p>}
      {!pending && state.ok && <p role="status" className="t-small mt-2 text-ok">{t("requestSent")}</p>}
    </form>
  );
}
