"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type CardItem = { href: string; label: string };

/**
 * Vertical-tree/card navigation for finance group landing pages.
 * No separator line, subtle borders, equal-width items.
 */
export function FinanceGroupCards({ items }: { items: CardItem[] }) {
  const pathname = usePathname();
  return (
    <div className="mb-6">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ href, label }) => {
          const isActive =
            pathname === href || (href !== "/" && pathname?.startsWith(href + "/"));
          return (
            <Link
              key={href}
              href={href}
              className={`
                block min-h-[52px] rounded-[5px] border px-4 py-3 text-sm font-medium
                transition-colors
                ${
                  isActive
                    ? "border-input bg-[var(--color-neutral-100)] text-[var(--shell-text-primary)]"
                    : "border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
                }
              `}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
