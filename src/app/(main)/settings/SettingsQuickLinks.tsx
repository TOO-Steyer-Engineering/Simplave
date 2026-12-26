"use client";

import Link from "next/link";

type QuickLinkItem = { href: string; label: string; desc?: string };

type SettingsQuickLinksProps = {
  title?: string;
  items: QuickLinkItem[];
};

export function SettingsQuickLinks({ title, items }: SettingsQuickLinksProps) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2 mb-6">
      {title && <div className="text-sm font-medium text-[var(--shell-text-secondary)]">{title}</div>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {items.map(({ href, label, desc }) => (
          <Link
            key={href}
            href={href}
            className="block rounded-[5px] border bg-[var(--shell-card-bg)] p-2 hover:bg-[var(--shell-nav-hover-bg)]"
          >
            <div className="text-sm font-medium">{label}</div>
            {desc && <div className="text-xs text-[var(--shell-text-muted)] mt-0.5">{desc}</div>}
          </Link>
        ))}
      </div>
    </div>
  );
}
