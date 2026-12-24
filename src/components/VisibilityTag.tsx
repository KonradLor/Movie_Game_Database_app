import { useTranslations } from "next-intl";
import type { Visibility } from "@prisma/client";
import Icon, { type IconName } from "./Icon";

export const VISIBILITY_ICON: Record<Visibility, IconName> = {
  EVERYONE: "globe",
  PUBLIC: "users",
  UNLISTED: "lock",
  PRIVATE: "lock",
};

// Matomumo žyma: ikona ir žodis, niekada vien spalva.
export default function VisibilityTag({ value }: { value: Visibility }) {
  const t = useTranslations("visibility");
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] leading-[18px] font-medium text-fg-2">
      <Icon name={VISIBILITY_ICON[value]} className="h-3.5 w-3.5 text-accent" />
      {t(value === "UNLISTED" ? "PRIVATE" : value)}
    </span>
  );
}
