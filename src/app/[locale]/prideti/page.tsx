import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/current-user";
import { pageTitleKey } from "@/lib/meta";
import EntryForm from "@/components/entry/EntryForm";
import PageHead from "@/components/PageHead";
import SignInNeeded from "@/components/SignInNeeded";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("form.addTitle");

export default async function AddPage() {
  if (!(await getCurrentUser())) return <SignInNeeded />;
  const t = await getTranslations();
  return (
    <main className="container-v2">
      <PageHead
        title={t("form.addTitle")}
        lead={t("form.addLead")}
        crumbs={[{ label: t("home.title"), href: "/" }, { label: t("form.addTitle") }]}
      />
      <EntryForm />
    </main>
  );
}
