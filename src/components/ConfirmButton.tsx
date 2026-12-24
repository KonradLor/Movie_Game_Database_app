"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Dialog from "./Dialog";

// Negrįžtamo veiksmo mygtukas: atidaro langą su paaiškinimu, o server action
// vykdomas tik patvirtinus. Pradinis fokusas - „Atšaukti“.
export default function ConfirmButton({
  action,
  fields,
  title,
  text,
  confirmLabel,
  className,
  children,
}: {
  action: (fd: FormData) => Promise<unknown>;
  fields: Record<string, string>;
  title: string;
  text: string;
  confirmLabel: string;
  className?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("actions");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <p className="t-small mt-2 text-fg-2">{text}</p>
        <form
          action={async (fd) => {
            await action(fd);
            setOpen(false);
          }}
          className="mt-6 flex justify-end gap-2"
        >
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <button type="button" data-autofocus className="btn btn-secondary" onClick={() => setOpen(false)}>
            {t("cancel")}
          </button>
          <button type="submit" className="btn btn-danger-solid">{confirmLabel}</button>
        </form>
      </Dialog>
    </>
  );
}
