import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";
import { genreLabels } from "@/lib/genres";
import { pickText, type MediaTranslations } from "@/lib/locale";
import { pageTitleKey } from "@/lib/meta";
import EntryForm from "@/components/entry/EntryForm";
import PageHead from "@/components/PageHead";

export const generateMetadata = (): Promise<Metadata> => pageTitleKey("form.editTitle");

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id } = await params;
  const t = await getTranslations();
  const locale = await getLocale();

  // Tik SAVO irasa galima redaguoti
  const item = await db.mediaItem.findFirst({
    where: { id, userId: user.id },
    include: { tags: { include: { tag: true } } },
  });
  if (!item) notFound();
  const { title } = pickText(item, locale);
  const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? "";

  return (
    <main className="container-v2">
      <PageHead
        title={t("form.editTitle")}
        crumbs={[
          { label: t("home.title"), href: "/" },
          { label: title, href: `/media/${id}` },
          { label: t("form.editTitle") },
        ]}
      />
      <EntryForm
        entry={{
          id: item.id,
          type: item.type,
          source: item.igdbId ? "IGDB" : item.tmdbId ? "TMDB" : null,
          title: item.title,
          description: item.description,
          translations: (item.translations ?? {}) as MediaTranslations,
          originalTitle: item.originalTitle,
          year: item.year,
          durationMin: item.durationMin,
          posterUrl: item.posterUrl,
          status: item.status,
          rating: item.rating,
          opinion: item.opinion,
          watchCount: item.watchCount,
          firstWatched: day(item.firstWatched),
          lastWatched: day(item.lastWatched),
          platform: item.platform,
          playedHours: item.playedHours,
          beatenHours: item.beatenHours,
          platinum: item.platinum,
          tags: genreLabels(item.tags.map((x) => x.tag.name), locale).join(", "),
          visibility: item.visibility,
        }}
      />
    </main>
  );
}
