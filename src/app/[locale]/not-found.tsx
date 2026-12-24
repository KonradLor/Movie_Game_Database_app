import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pageTitleKey } from "@/lib/meta";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("notFound.title");

// Lokalizuotas 404: paaiškinimas ir du keliai atgal (LD4 maketas E-5, būsena B).
export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <main className="container-v2 flex min-h-[50vh] flex-col items-center justify-center text-center">
      <p className="text-gradient font-head text-6xl font-bold">404</p>
      <h1 className="t-h2 mt-4">{t("title")}</h1>
      <p className="mt-2 text-fg-2">{t("text")}</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn btn-primary">{t("home")}</Link>
        <Link href="/apie" className="btn btn-secondary">{t("about")}</Link>
      </div>
    </main>
  );
}
