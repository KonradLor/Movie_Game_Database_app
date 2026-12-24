import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("breadcrumbs")}>
      <ol className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg-2">
        {items.map((c, i) => (
          <li key={i} className="flex min-w-0 items-center gap-2">
            {i > 0 && <span aria-hidden="true" className="text-fg-3">›</span>}
            {c.href ? (
              <Link href={c.href} className="hover:text-fg hover:underline">{c.label}</Link>
            ) : (
              <span aria-current={i === items.length - 1 ? "page" : undefined} className="truncate text-fg">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Vienoda kiekvieno puslapio antraštė: kelias, h1, vienas paaiškinantis sakinys.
export default function PageHead({
  title,
  lead,
  crumbs,
  children,
}: {
  title: string;
  lead?: string;
  crumbs?: Crumb[];
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {crumbs && <Breadcrumbs items={crumbs} />}
        <h1 className={`t-h1 break-words ${crumbs ? "mt-2" : ""}`}>{title}</h1>
        {lead && <p className="mt-1 max-w-3xl text-fg-2">{lead}</p>}
      </div>
      {children}
    </header>
  );
}

// Tuščia būsena: kas čia bus ir ką daryti toliau.
export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="dashed flex min-h-[240px] flex-col items-center justify-center gap-2 p-8 text-center">
      <h2 className="t-h3">{title}</h2>
      {text && <p className="t-small max-w-md text-fg-2">{text}</p>}
      {children && <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>}
    </section>
  );
}
