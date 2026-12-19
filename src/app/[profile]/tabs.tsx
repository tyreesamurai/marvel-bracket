"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "watchlist", label: "Watchlist" },
  { href: "top-ten", label: "Top 10" },
  { href: "bracket", label: "Bracket" },
];

export function Tabs({ slug }: { slug: string }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
      {TABS.map((tab) => {
        const href = `/${slug}/${tab.href}`;
        const active = pathname === href;
        return (
          <Link
            key={tab.href}
            href={href}
            className={`rounded-md px-3 py-1.5 text-sm ${
              active
                ? "bg-white font-medium shadow-sm dark:bg-zinc-700"
                : "text-zinc-500 hover:text-current"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
