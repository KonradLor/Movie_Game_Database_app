import type { Metadata } from "next";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { pageTitle } from "@/lib/meta";
import MediaTile from "@/components/MediaTile";
import PageHead, { EmptyState } from "@/components/PageHead";

const load = cache((id: string) => db.company.findUnique({ where: { id } }));
type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const company = await load((await params).id);
  return pageTitle(company?.name ?? (await getTranslations("notFound"))("title"));
}

export default async function CompanyPage({ params }: Params) {
  const company = await load((await params).id);
  if (!company) notFound();
  const t = await getTranslations();
  const user = await getCurrentUser();
  // Company yra bendras cache; rodomi tik dabartinio vartotojo irasai. Uzklausa per
  // irasus (ne kreditus), todel kurejas ir leidejas viename asmenyje nesidubliuoja.
  const works = user
    ? await db.mediaItem.findMany({
        where: { userId: user.id, credits: { some: { companyId: company.id } } },
        orderBy: { year: "desc" },
      })
    : [];

  return (
    <main className="container-v2">
      <PageHead title={company.name} crumbs={[{ label: t("nav.home"), href: "/" }, { label: company.name }]}>
        {company.logoUrl && (
          <span className="rounded-lg bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={company.logoUrl} alt="" className="h-10 w-auto" />
          </span>
        )}
      </PageHead>
      <h2 className="t-h2 mb-5">{t("detail.inCollection")}</h2>
      {works.length === 0 ? (
        <EmptyState title={t("detail.noneInCollection")} />
      ) : (
        <div className="grid grid-cols-3 gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-6">
          {works.map((m) => (
            <MediaTile key={m.id} item={m} />
          ))}
        </div>
      )}
    </main>
  );
}
