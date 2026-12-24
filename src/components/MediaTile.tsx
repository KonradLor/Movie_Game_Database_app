import { useLocale, useTranslations } from "next-intl";
import type { MediaStatus, MediaType, Visibility } from "@prisma/client";
import { Link } from "@/i18n/navigation";
import { pickText } from "@/lib/locale";
import Icon from "./Icon";
import Poster from "./Poster";
import VisibilityTag from "./VisibilityTag";

export interface TileItem {
  id: string;
  type: MediaType;
  title: string;
  description?: string | null;
  translations?: unknown;
  year: number | null;
  durationMin: number | null;
  posterUrl: string | null;
  rating: number | null;
  status?: MediaStatus;
  visibility: Visibility;
}

// Plytelė galerijose. author = kieno įrašas (vieša ar draugų galerija); be jo rodoma
// matomumo žyma, kad savininkas visada matytų, kas jo įrašą mato (NFR-07).
export default function MediaTile({
  item,
  author,
  sample = false,
  preview = false,
  children,
}: {
  item: TileItem;
  author?: string;
  sample?: boolean; // pavyzdys lankytojui: be nuorodos, aiškiai pažymėtas
  preview?: boolean; // formos peržiūra: įrašo dar nėra, todėl be nuorodos
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { title } = pickText({ ...item, description: null }, locale);
  const meta = [
    item.year,
    t(`type.${item.type}`),
    item.durationMin && `${item.durationMin} ${t("card.minutes")}`,
  ].filter(Boolean);

  const body = (
    <>
      <Poster url={item.posterUrl} title={title} decorative>
        {item.rating ? (
          <span className="rating">
            <span aria-hidden="true">★ {item.rating}</span>
            <span className="sr-only">{t("card.rating", { n: item.rating })}</span>
          </span>
        ) : null}
        {item.status === "PLAYING" && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-[rgb(11_11_16/0.85)] px-2 py-0.5 text-xs font-semibold text-live">
            <span className="dot" /> {t("now.badge")}
          </span>
        )}
      </Poster>
      <h3 className="mt-2 truncate text-sm font-semibold text-fg" title={title}>{title}</h3>
      <p className="text-[13px] leading-[18px] text-fg-3">{meta.join(" · ")}</p>
      <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {author && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] leading-[18px] text-fg-2">
            <span className="avatar avatar-sm" aria-hidden="true">{author.replace("#", "").charAt(0).toUpperCase()}</span>
            <span className="truncate">{author}</span>
          </span>
        )}
        {sample ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] leading-[18px] text-fg-2">
            <Icon name="star" className="h-3.5 w-3.5 text-accent" /> {t("visitor.sample")}
          </span>
        ) : (
          <VisibilityTag value={item.visibility} />
        )}
      </div>
    </>
  );

  if (sample || preview) return <article className="tile">{body}</article>;
  if (children)
    return (
      <article className="tile">
        <Link href={`/media/${item.id}`} className="block min-w-0 rounded-lg">{body}</Link>
        <div className="mt-auto pt-3">{children}</div>
      </article>
    );
  return <Link href={`/media/${item.id}`} className="tile">{body}</Link>;
}
