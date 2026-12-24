import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/current-user";
import { pageTitleKey } from "@/lib/meta";
import FeedbackForm from "@/components/FeedbackForm";
import PageHead from "@/components/PageHead";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("feedback.title");

export default async function FeedbackPage() {
  const t = await getTranslations("feedback");
  const user = await getCurrentUser();
  return (
    <main className="container-v2">
      <div className="max-w-[792px]">
        <PageHead title={t("title")} lead={t("intro")} />
        <FeedbackForm signedIn={!!user} />
      </div>
    </main>
  );
}
