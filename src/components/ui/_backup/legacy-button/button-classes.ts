/**
 * Kanonische Button-Optik (Design-System) als reine Funktion.
 *
 * Bewusst OHNE "use client": So kann der Klassen-String sowohl in Server-
 * als auch Client-Components verwendet werden (z. B. auf `<Link>`/`<a>`, die
 * wie Buttons aussehen sollen). Die Farben kommen aus den CSS-Utilities in
 * `globals.css` (`btn-primary`, `ui-btn-*`, `ui-link`) → zentral über Tokens.
 */
export type ButtonVariant =
  | "primary"
  | "secondary"
  | "destructive"
  | "success"
  | "warning"
  | "ghost"
  | "link";

export type ButtonSize = "md" | "sm" | "icon";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "btn-primary",
  secondary: "ui-btn-secondary",
  destructive: "ui-btn-destructive",
  success: "ui-btn-success",
  warning: "ui-btn-warning",
  ghost: "ui-btn-ghost",
  link: "ui-link",
};

/**
 * Größen-Overrides. Die Grund-Geometrie (Höhe min. 44px, Padding, Border,
 * Ring, Schatten) liefern die CSS-Utilities in globals.css. md übernimmt
 * diese 1:1; sm/icon reduzieren gezielt die Höhe über min-h-Utilities
 * (Tailwind-Utility-Layer gewinnt gegen @layer components).
 */
const SIZE_CLASS: Record<ButtonSize, string> = {
  md: "px-4 text-sm",
  sm: "min-h-[2rem] px-3 text-xs",
  icon: "w-11 px-0",
};

const BASE_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-md whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)] disabled:opacity-50 disabled:pointer-events-none";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Kanonischer Klassen-String für einen Button-Look.
 * Auch auf `<Link>`/`<a>` anwendbar, die wie Buttons aussehen sollen
 * (Single Source of Truth für die Optik – nicht für jede Seite neu stylen).
 */
export function buttonClasses(opts?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  const variant = opts?.variant ?? "primary";
  const size = opts?.size ?? "md";
  const sizeClass = variant === "link" ? "" : SIZE_CLASS[size];
  return cx(BASE_CLASS, VARIANT_CLASS[variant], sizeClass, opts?.className);
}
