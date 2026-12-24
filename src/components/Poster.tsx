import { posterSrc } from "@/lib/poster";

// Plakatas (2:3) su vietos rezervavimu ir pavadinimu, kai paveikslėlio nėra.
export default function Poster({
  url,
  title,
  className = "",
  eager = false,
  decorative = false,
  children,
}: {
  url: string | null | undefined;
  title: string;
  className?: string;
  eager?: boolean;
  decorative?: boolean; // pavadinimas jau parašytas greta
  children?: React.ReactNode;
}) {
  const src = posterSrc(url);
  return (
    <div className={`poster ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={decorative ? "" : title}
          width={342}
          height={513}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
        />
      ) : (
        <span
          aria-hidden={decorative}
          className="flex h-full items-center justify-center p-2 text-center text-xs text-fg-2"
        >
          {title}
        </span>
      )}
      {children}
    </div>
  );
}
