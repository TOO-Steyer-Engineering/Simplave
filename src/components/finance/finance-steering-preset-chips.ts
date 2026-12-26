import { FINANCE_WATCHLIST_SHELL_BORDER_CLASS } from "@/lib/finance/finance-ui-patterns";
import { cn } from "@/lib/utils";

export const STEERING_PRESET_CHIP_BASE =
  "inline-flex h-7 shrink-0 items-center rounded-[5px] border px-2.5 text-xs font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export type SteeringPresetChipTone = "neutral" | "indigo" | "violet" | "sky" | "amber";

export function steeringViewsTabLabel(title: string, count: number): string {
  return count > 0 ? `${title} (${count})` : title;
}

export function steeringPresetChipClass(
  active: boolean,
  tone: SteeringPresetChipTone = "neutral"
): string {
  if (active) {
    return cn(
      STEERING_PRESET_CHIP_BASE,
      FINANCE_WATCHLIST_SHELL_BORDER_CLASS,
      "bg-[var(--theme-brand-primary)] text-[var(--theme-interactive-fg)] shadow-sm hover:bg-[var(--theme-interactive-hover)] dark:bg-[var(--theme-brand-primary)] dark:text-[var(--theme-interactive-fg)]"
    );
  }
  const inactive: Record<SteeringPresetChipTone, string> = {
    neutral:
      "border-border bg-background text-foreground hover:bg-muted dark:border-border dark:bg-background dark:text-foreground dark:hover:bg-muted",
    indigo:
      "border-[var(--theme-brand-callout-border)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/50",
    violet:
      "border-[var(--theme-brand-callout-border)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/50",
    sky: "border-[var(--theme-brand-callout-border)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/50",
    amber:
      "ui-status ui-status--warn",
  };
  return cn(STEERING_PRESET_CHIP_BASE, inactive[tone]);
}

export function steeringPresetActionChipClass(tone: SteeringPresetChipTone = "neutral"): string {
  const tones: Record<SteeringPresetChipTone, string> = {
    neutral:
      "border-border bg-background text-foreground hover:bg-muted dark:border-border dark:bg-background dark:text-foreground dark:hover:bg-muted",
    indigo:
      "border-[var(--theme-brand-primary)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/60",
    violet:
      "border-[var(--theme-brand-primary)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/60",
    sky: "border-[var(--theme-brand-primary)] bg-white text-[var(--theme-ink)] hover:bg-[var(--theme-brand-callout-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)] dark:hover:bg-[var(--theme-tint)]/50",
    amber:
      "ui-status ui-status--warn",
  };
  return cn(STEERING_PRESET_CHIP_BASE, tones[tone]);
}

export function steeringPresetMetaChipClass(): string {
  return cn(
    STEERING_PRESET_CHIP_BASE,
    "max-w-none cursor-default border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-2 text-[10px] font-medium text-[var(--shell-text-secondary)]"
  );
}
