"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import Icon from "./Icon";

export default function SearchBar({ initialQ, cat }: { initialQ?: string; cat?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [q, setQ] = useState(initialQ || "");

  function go(value: string) {
    const params = new URLSearchParams();
    if (cat) params.set("cat", cat);
    if (value.trim()) params.set("q", value.trim());
    const s = params.toString();
    router.push(s ? `/?${s}` : "/");
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go(q);
      }}
      className="relative w-full max-w-[340px]"
    >
      <button type="submit" aria-label={t("actions.search")} className="absolute left-1 top-1/2 -translate-y-1/2 rounded-md p-2.5 text-fg-3 hover:text-fg">
        <Icon name="search" />
      </button>
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          // Išvalius lauką (ir naršyklės „x“ mygtuku) grįžta visas sąrašas.
          if (!e.target.value && initialQ) go("");
        }}
        aria-label={t("home.searchLabel")}
        placeholder={t("home.searchPlaceholder")}
        className="input pl-11"
      />
    </form>
  );
}
