#!/usr/bin/env node
/**
 * Einmalige Migration: häufige Tailwind-Blau-Muster → Theme-Utilities / Tokens.
 * Ausführen: node scripts/migrate-theme-blues.mjs
 */
import fs from "node:fs";
import path from "node:path";

function* walkTsx(dir) {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === "node_modules") continue;
      yield* walkTsx(p);
    } else if (p.endsWith(".tsx") || p.endsWith(".ts")) {
      yield p;
    }
  }
}

/** Längere Muster zuerst */
const REPLACEMENTS = [
  ["text-blue-600 hover:underline dark:text-blue-400", "ui-link"],
  ["font-medium text-blue-600 hover:underline dark:text-blue-400", "font-medium ui-link"],
  ["text-sm font-medium text-blue-600 hover:underline dark:text-blue-400", "text-sm font-medium ui-link"],
  ["inline-flex text-sm text-blue-600 hover:underline dark:text-blue-400", "inline-flex text-sm ui-link"],
  ["mt-2 inline-flex text-sm text-blue-600 hover:underline dark:text-blue-400", "mt-2 inline-flex text-sm ui-link"],
  ["mt-1 inline-flex text-sm text-blue-600 hover:underline dark:text-blue-400", "mt-1 inline-flex text-sm ui-link"],
  ["text-blue-600 hover:underline disabled:opacity-50", "ui-link disabled:opacity-50"],
  ["font-medium text-blue-600 hover:underline", "font-medium ui-link"],
  ["text-sm text-blue-600 hover:underline", "text-sm ui-link"],
  ["text-xs text-blue-600 hover:underline", "text-xs ui-link"],
  ["text-blue-600 hover:underline", "ui-link"],
  ["text-blue-600 dark:text-blue-400", "text-company-primary"],
  ["text-blue-800 dark:text-blue-200", "text-company-primary"],
  ["text-blue-800 dark:text-blue-300", "text-company-primary"],
  ["text-blue-900 dark:text-blue-200", "text-company-primary"],
  ["text-blue-700 dark:text-blue-300", "text-company-primary"],
  ["text-blue-800", "text-company-primary"],
  ["text-blue-900", "text-company-primary"],
  ["text-blue-700", "text-company-primary"],
  ["text-blue-600", "text-company-primary"],
  ["text-blue-400", "text-company-primary"],
  ["text-sky-600", "text-company-primary"],
  ["text-sky-700", "text-company-primary"],
  ["text-indigo-700 dark:text-indigo-200", "text-company-primary"],
  ["text-indigo-800 dark:text-indigo-300", "text-company-primary"],
  ["text-indigo-600", "text-company-primary"],
  ["text-indigo-800", "text-company-primary"],
  ["text-indigo-700", "text-company-primary"],
  ["border-blue-600", "border-[var(--theme-brand-primary)]"],
  ["border-blue-200", "border-[var(--theme-card-accent-border)]"],
  ["border-blue-100", "border-[var(--theme-card-accent-border)]"],
  ["ring-blue-500", "ring-[var(--theme-focus-ring)]"],
  ["bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300", "ui-badge-brand-soft"],
  ["bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400", "ui-badge-brand-soft"],
  ["bg-blue-100 text-blue-800", "ui-badge-brand-soft"],
  ["bg-blue-50 border border-blue-200", "ui-theme-hint-panel"],
  ["bg-blue-50/30", "ui-surface-brand-tint"],
  ["bg-blue-50 dark:bg-blue-900/30", "ui-surface-brand-tint"],
  ["bg-blue-50", "ui-surface-brand-tint"],
  [
    "hover:bg-blue-50",
    "hover:bg-[color-mix(in_srgb,var(--theme-brand-primary)_10%,var(--shell-card-bg))]",
  ],
  ["bg-blue-100", "bg-[var(--theme-badge-soft-bg)]"],
  [
    "dark:bg-blue-900/30",
    "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)]",
  ],
  ["bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300", "ui-badge-brand-soft"],
  ["dark:text-blue-300", "dark:text-[var(--theme-badge-soft-text)]"],
  ["dark:text-blue-200", "dark:text-[var(--theme-badge-soft-text)]"],
  ["dark:text-blue-100", "dark:text-[var(--theme-nav-active-text)]"],
  ["dark:hover:bg-blue-950/50", "dark:hover:bg-[color-mix(in_srgb,var(--theme-brand-primary)_14%,var(--shell-card-bg))]"],
  ["dark:bg-blue-950/30", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_12%,var(--shell-card-bg))]"],
  ["dark:bg-blue-950/50", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_16%,var(--shell-card-bg))]"],
  ["dark:bg-blue-900/40", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)]"],
  ["dark:bg-blue-900/50", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_28%,transparent)]"],
  ["dark:bg-blue-900/20", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_18%,transparent)]"],
  ["dark:bg-blue-800", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_32%,transparent)]"],
  ["dark:bg-blue-900", "dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_26%,transparent)]"],
  ["dark:border-blue-900/40", "dark:border-[var(--shell-border-strong)]"],
  ["dark:border-blue-900", "dark:border-[var(--shell-border-strong)]"],
  ["dark:border-blue-800", "dark:border-[var(--shell-border-strong)]"],
  ["dark:border-blue-700", "dark:border-[var(--theme-card-accent-border)]"],
  ["border-blue-900", "border-[var(--shell-border-strong)]"],
  ["border-blue-800", "border-[var(--theme-card-accent-border)]"],
  ["border-blue-700", "border-[var(--theme-card-accent-border)]"],
  ["border-blue-500", "border-[var(--theme-brand-primary)]"],
  ["border-blue-400", "border-[var(--theme-card-accent-border)]"],
  ["border-blue-300", "border-[var(--theme-card-accent-border)]"],
  ["hover:border-blue-500", "hover:border-[var(--theme-brand-primary)]"],
  ["hover:bg-blue-200", "hover:bg-[color-mix(in_srgb,var(--theme-brand-primary)_20%,var(--shell-muted-bg))]"],
  ["focus:border-blue-500", "focus:border-[var(--theme-brand-primary)]"],
  ["bg-blue-200", "bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,var(--shell-muted-bg))]"],
  ["bg-blue-700", "bg-[color-mix(in_srgb,var(--theme-brand-primary)_45%,var(--shell-muted-bg))]"],
  ["bg-blue-800", "bg-[color-mix(in_srgb,var(--theme-brand-primary)_38%,var(--shell-muted-bg))]"],
  ["bg-blue-900/50", "bg-[color-mix(in_srgb,var(--theme-brand-primary)_30%,transparent)]"],
  ["bg-blue-400", "bg-[var(--theme-brand-primary)]"],
  ["text-blue-950", "text-[var(--shell-text-primary)]"],
  ["bg-indigo-100", "bg-[color-mix(in_srgb,var(--theme-brand-secondary)_24%,var(--shell-muted-bg))]"],
  ["dark:bg-indigo-900/40", "dark:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_28%,transparent)]"],
  ["dark:bg-indigo-900", "dark:bg-[color-mix(in_srgb,var(--theme-brand-secondary)_30%,transparent)]"],
  ["dark:text-indigo-200", "dark:text-[var(--theme-badge-soft-text)]"],
  ["dark:text-indigo-300", "dark:text-[var(--theme-badge-soft-text)]"],
];

const root = path.join(process.cwd(), "src");
let files = 0;
let changed = 0;
for (const file of walkTsx(root)) {
  let s = fs.readFileSync(file, "utf8");
  const orig = s;
  for (const [from, to] of REPLACEMENTS) {
    s = s.split(from).join(to);
  }
  if (s !== orig) {
    fs.writeFileSync(file, s);
    changed++;
  }
  files++;
}
console.log(`Scanned ${files} files, updated ${changed}.`);
