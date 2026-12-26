import { cn } from "@/lib/utils";

/**
 * Einheitliche Shell-Filter-Controls (DatePicker, NativeSelect, Inputs).
 * Native Felder: `ui-input` (globals.css). DatePicker-Trigger: Tailwind-Utilities
 * in derselben Schicht wie Button — sonst gewinnt `h-8`/`rounded-lg` vom Button.
 */
export const SHELL_FILTER_WRAPPER_CLASS = "w-full";

/** `<input>`, `<select>` (NativeSelect `selectClassName`). */
export const SHELL_FILTER_CONTROL_CLASS = "ui-input";

/** DatePicker / Button-Trigger — gleiche Höhe, Radius und Shell-Farben wie `ui-input`. */
export const SHELL_FILTER_TRIGGER_CLASS = cn(
  "h-10 min-h-10 w-full justify-start gap-2 rounded-lg border px-3 font-normal shadow-none",
  "border-[var(--shell-border-strong)] bg-[var(--shell-card-bg)] text-[var(--shell-text-primary)]",
  "hover:bg-[var(--shell-card-bg)] hover:border-[var(--shell-border-strong)] hover:text-[var(--shell-text-primary)]",
  "active:translate-y-0",
  "focus-visible:border-[var(--theme-brand-primary)] focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)]",
  "data-[empty=true]:text-muted-foreground",
);

export function isShellFilterTriggerClass(className?: string): boolean {
  if (!className) return false;
  return (
    className.includes("shell-border-strong") ||
    className.includes("ui-combobox-trigger") ||
    className.includes(SHELL_FILTER_CONTROL_CLASS)
  );
}
