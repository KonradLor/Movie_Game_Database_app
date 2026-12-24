import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "./TopBar";

// Poraštė kiekviename puslapyje: Apie / Atsiliepimai / Privatumas + TMDB ir IGDB
// priskyrimas (TMDB naudojimo sąlygos; LD4 P-13).
export default async function Footer() {
  const t = await getTranslations();
  const cls = "text-fg-2 hover:text-fg hover:underline";
  return (
    <footer className="mt-16 border-t border-line text-sm">
      <div className="container-v2 flex flex-wrap items-center gap-x-6 gap-y-3 py-8">
        <span className="flex items-center gap-2 font-head font-semibold text-fg-2">
          <Logo title={t("app.title")} />
        </span>
        <Link href="/apie" className={cls}>{t("footer.about")}</Link>
        <Link href="/atsiliepimai" className={cls}>{t("footer.feedback")}</Link>
        <Link href="/apie#duomenys" className={cls}>{t("footer.privacy")}</Link>
        <p className="max-w-2xl text-fg-3 lg:ml-6 lg:flex-1">{t("footer.sources")}</p>
      </div>
    </footer>
  );
}
