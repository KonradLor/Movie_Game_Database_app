"use client";

import { Link, usePathname } from "@/i18n/navigation";
import Icon, { type IconName } from "./Icon";

export interface NavItem {
  href: string;
  label: string;
  icon?: IconName;
  count?: number;
  countLabel?: string;
}

// Aktyvus punktas: tikslus adresas arba jo vaikai. Įrašo ir pridėjimo puslapiai
// priklauso „Pradžiai“ (dienoraščiui).
function isActive(href: string, path: string): boolean {
  if (href === "/") return path === "/" || path.startsWith("/media/");
  return path === href || path.startsWith(`${href}/`);
}

export default function NavLinks({ groups, label }: { groups: NavItem[][]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1 xl:gap-0.5">
      {groups.map((items, g) => (
        <div key={g} className="contents">
          {g > 0 && <span aria-hidden="true" className="mx-2 h-6 xl:mx-1 w-px bg-line" />}
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={isActive(i.href, path) ? "page" : undefined}
              className="nav-link"
            >
              {i.icon && <Icon name={i.icon} />}
              {i.label}
              {i.count ? (
                <span className="count">
                  {i.count > 99 ? "99+" : i.count}
                  <span className="sr-only"> {i.countLabel}</span>
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
