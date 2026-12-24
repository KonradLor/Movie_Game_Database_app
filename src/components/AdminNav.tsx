import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import Icon from "./Icon";

export default async function AdminNav({ current }: { current: "overview" | "feedback" }) {
  const t = await getTranslations("feedbackAdmin");
  const fresh = await db.feedback.count({ where: { status: "NEW" } });
  const cls = (on: boolean) => `seg-item ${on ? "on" : ""}`;
  return (
    <nav className="seg" aria-label={t("sections")}>
      <Link href="/admin" aria-current={current === "overview" ? "page" : undefined} className={cls(current === "overview")}>
        <Icon name="grid" /> {t("overview")}
      </Link>
      <Link href="/admin/atsiliepimai" aria-current={current === "feedback" ? "page" : undefined} className={cls(current === "feedback")}>
        <Icon name="message" /> {t("title")} {fresh > 0 && <span className="count">{fresh}</span>}
      </Link>
    </nav>
  );
}
