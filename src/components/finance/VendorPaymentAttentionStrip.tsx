"use client";

import Link from "next/link";
import { ReportingKpiCard } from "@/components/company/ReportingKpiCard";

export type AttentionStripHero = {
  key: string;
  label: string;
  value: number;
  variant: "default" | "success" | "warning" | "error";
  href: string;
};

type Props = {
  title: string;
  heroes: AttentionStripHero[];
};

export function VendorPaymentAttentionStrip({ title, heroes }: Props) {
  return (
    <section className="ui-section space-y-3 p-4" aria-labelledby="vpr-attention-title">
      <h2
        id="vpr-attention-title"
        className="text-sm font-semibold text-[var(--shell-text-primary)]"
      >
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {heroes.map((hero) => (
          <Link
            key={hero.key}
            href={hero.href}
            className="block rounded-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--shell-focus-ring)]"
          >
            <ReportingKpiCard label={hero.label} value={hero.value} variant={hero.variant} />
          </Link>
        ))}
      </div>
    </section>
  );
}
