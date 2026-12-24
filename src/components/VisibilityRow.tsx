"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Visibility } from "@prisma/client";
import { setVisibilityAction } from "@/lib/actions";
import Dialog from "./Dialog";
import Icon from "./Icon";
import VisibilityPicker from "./VisibilityPicker";
import { VISIBILITY_ICON } from "./VisibilityTag";

// Įrašo puslapio eilutė „Matomumas: Draugams“ su sakiniu ir „Keisti“.
export default function VisibilityRow({ id, value }: { id: string; value: Visibility }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Visibility>(value);
  const shown = value === "UNLISTED" ? "PRIVATE" : value;

  return (
    <section className="surface flex items-center gap-4 p-4">
      <span className="ic bg-surface-2"><Icon name={VISIBILITY_ICON[value]} /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px] font-semibold">
          {t("form.visibility")}: {t(`visibility.${shown}`)}
        </h2>
        <p className="t-small text-fg-2">{t(`visibilityHint.${shown}`)}</p>
      </div>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
      >
        {t("actions.change")}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("form.visibilityTitle")}>
        <form
          className="mt-4"
          action={async (fd) => {
            await setVisibilityAction(fd);
            setOpen(false);
          }}
        >
          <input type="hidden" name="id" value={id} />
          <VisibilityPicker value={draft} onChange={setDraft} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>{t("actions.cancel")}</button>
            <button type="submit" className="btn btn-primary">{t("actions.save")}</button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
