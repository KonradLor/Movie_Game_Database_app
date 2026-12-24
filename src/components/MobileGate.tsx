import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/current-user";
import { signInAction } from "@/lib/auth-actions";
import { ENROLL_URL } from "@/lib/links";
import LanguageSwitcher from "./LanguageSwitcher";

// Rodoma TIK mazame ekrane (<768px): portalas samoningai skirtas kompiuteriui (LD4 1 dalis).
// Prisijungti ar uzsiregistruoti galima ir cia (P-15), kad kompiuteryje viskas jau veiktu.
export default async function MobileGate() {
  const t = await getTranslations();
  const user = await getCurrentUser();

  return (
    <main className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-bg px-6 py-10 text-center md:hidden">
      <div className="absolute right-3 top-3"><LanguageSwitcher /></div>
      <div className="surface w-full max-w-sm p-6">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-on-accent">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="3" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 17v4" />
          </svg>
        </div>
        <h1 className="t-h2">{t("mobile.title")}</h1>
        <p className="t-small mt-3 text-fg-2">{t("mobile.message")}</p>
        <p className="t-small mt-2 text-fg-3">{t("mobile.hint")}</p>
        {user ? (
          <p className="t-small mt-5 text-fg-2">{t("mobile.signedIn", { name: user.name || `#${user.userNumber}` })}</p>
        ) : (
          <div className="mt-5 flex flex-col gap-2">
            <a href={ENROLL_URL} className="btn btn-primary">{t("nav.register")}</a>
            <form action={signInAction}>
              <button type="submit" className="btn btn-secondary w-full">{t("nav.login")}</button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
