"use client";

import { useEffect, useId, useRef } from "react";

// Modalinis langas ant naršyklės <dialog>: fokuso spąstai, Esc ir fonas veikia patys.
export default function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Pavojinguose languose pradinis fokusas ant saugaus pasirinkimo (LD4 E-3), o
      // pasirinkimų sąraše - ant dabar pažymėto.
      d.querySelector<HTMLElement>("[data-autofocus], input[type=radio]:checked")?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <>
          <h2 id={titleId} className="t-h3">{title}</h2>
          {children}
        </>
      )}
    </dialog>
  );
}
