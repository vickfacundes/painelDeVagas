"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const ITEMS = [
  { href: "/", label: "Painel" },
  { href: "/vagas", label: "Vagas" },
  { href: "/candidaturas", label: "Candidaturas" },
  { href: "/preferencias", label: "Preferências" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="-mb-px flex gap-1 overflow-x-auto">
      {ITEMS.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cx("whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors", active ? "border-accent text-fg" : "border-transparent text-fg-2 hover:text-fg")}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
