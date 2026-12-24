import { getTranslations } from "next-intl/server";
import { signInAction } from "@/lib/auth-actions";
import { ENROLL_URL } from "@/lib/links";
import { EmptyState } from "./PageHead";

// Asmeninis puslapis neprisijungus (pvz. sena nuoroda): paaiškinimas vietoj tuščio sąrašo ar 404.
export default async function SignInNeeded() {
  const t = await getTranslations();
  return (
    <main className="container-v2">
      <h1 className="sr-only">{t("signIn.title")}</h1>
      <EmptyState title={t("signIn.title")} text={t("signIn.text")}>
        <form action={signInAction}>
          <button type="submit" className="btn btn-primary">{t("nav.login")}</button>
        </form>
        <a href={ENROLL_URL} className="btn btn-secondary">{t("nav.register")}</a>
      </EmptyState>
    </main>
  );
}
