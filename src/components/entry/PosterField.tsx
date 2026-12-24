"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { POSTER_MAX_CHARS } from "@/lib/poster";
import Icon from "@/components/Icon";

// Paveikslėlis sumažinamas pačioje naršyklėje: į serverį keliauja ~50 KB, ne nuotraukos MB.
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const w = Math.min(500, bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = Math.max(1, Math.min(1500, Math.round((bmp.height * w) / bmp.width)));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const quality of [0.86, 0.7, 0.5]) {
    const uri = canvas.toDataURL("image/jpeg", quality);
    if (uri.length <= POSTER_MAX_CHARS) return uri;
  }
  throw new Error("too big");
}

const isOwn = (v: string) => v.startsWith("data:") || v.startsWith("/api/media/");

// Plakatas: nuoroda arba failas iš kompiuterio.
export default function PosterField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useTranslations("form");
  const file = useRef<HTMLInputElement>(null);
  const [bad, setBad] = useState(false);

  return (
    <div>
      <label className="label" htmlFor="posterUrl">{t("poster")}</label>
      <input type="hidden" name="posterUrl" value={value} />
      <div className="flex gap-2">
        {isOwn(value) ? (
          <div className="input flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><Icon name="image" className="h-5 w-5 text-accent" /> {t("posterUploaded")}</span>
            <button type="button" className="link text-sm" onClick={() => onChange("")}>{t("posterRemove")}</button>
          </div>
        ) : (
          <input
            id="posterUrl"
            type="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://…"
            className="input"
          />
        )}
        <button type="button" className="btn btn-secondary h-11" onClick={() => file.current?.click()}>
          <Icon name="image" /> {t("posterUpload")}
        </button>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              onChange(await shrink(f));
              setBad(false);
            } catch {
              setBad(true);
            }
          }}
        />
      </div>
      {bad ? <p role="alert" className="error mt-1">{t("posterBad")}</p> : <p className="help">{t("posterHint")}</p>}
    </div>
  );
}
