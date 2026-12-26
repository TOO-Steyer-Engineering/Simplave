/**
 * Button-Varianten ohne React-Kontext.
 * Server-Komponenten importieren von hier, damit `createContext` nicht in den RSC-Bundle gerät.
 * Legacy-Backup: `_backup/legacy-button/button-classes.ts`
 */
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[5px] border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-[var(--theme-brand-primary)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-brand-primary)] active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[var(--theme-button-primary-bg)] bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)] hover:border-[var(--theme-brand-secondary)] hover:bg-[var(--theme-brand-secondary)] hover:text-[var(--fg-on-accent)]",
        outline:
          "border-[var(--color-divider,var(--shell-border-subtle))] bg-transparent text-card-foreground hover:border-[var(--theme-brand-primary)] hover:bg-[var(--theme-brand-primary)] hover:!text-[var(--fg-on-accent)] aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "border border-transparent bg-secondary text-secondary-foreground hover:border-[var(--theme-brand-primary)] hover:bg-[var(--theme-brand-primary)] hover:!text-[var(--fg-on-accent)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "text-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        success:
          "ui-status ui-status--ok",
        warning:
          "ui-status ui-status--warn",
        link: "text-[var(--theme-link)] underline-offset-4 hover:text-[var(--theme-link-hover)] hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-6 gap-1 px-2.5 text-xs in-data-[slot=button-group]:rounded-none in-data-[slot=button-group]:first:rounded-l-[5px]! in-data-[slot=button-group]:last:rounded-r-[5px]! has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-3 text-[0.8rem] in-data-[slot=button-group]:rounded-none in-data-[slot=button-group]:first:rounded-l-[5px]! in-data-[slot=button-group]:last:rounded-r-[5px]! has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-8",
        "icon-xs":
          "size-6 in-data-[slot=button-group]:rounded-none in-data-[slot=button-group]:first:rounded-l-[5px]! in-data-[slot=button-group]:last:rounded-r-[5px]! [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 in-data-[slot=button-group]:rounded-none in-data-[slot=button-group]:first:rounded-l-[5px]! in-data-[slot=button-group]:last:rounded-r-[5px]!",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "default",
    },
  },
);

/** Legacy-Varianten aus dem alten Design-System (Backup: `_backup/legacy-button/`). */
export type LegacyButtonVariant =
  | "primary"
  | "secondary"
  | "destructive"
  | "success"
  | "warning"
  | "ghost"
  | "link";

export type ShadcnButtonVariant = NonNullable<
  VariantProps<typeof buttonVariants>["variant"]
>;

export type ButtonVariant = LegacyButtonVariant | ShadcnButtonVariant;

export type LegacyButtonSize = "md" | "sm" | "icon";

export type ShadcnButtonSize = NonNullable<
  VariantProps<typeof buttonVariants>["size"]
>;

export type ButtonSize = LegacyButtonSize | ShadcnButtonSize;

const LEGACY_VARIANT_MAP: Record<LegacyButtonVariant, ShadcnButtonVariant> = {
  primary: "default",
  secondary: "outline",
  destructive: "destructive",
  success: "success",
  warning: "warning",
  ghost: "ghost",
  link: "link",
};

const LEGACY_SIZE_MAP: Record<LegacyButtonSize, ShadcnButtonSize> = {
  md: "default",
  sm: "sm",
  icon: "icon",
};

function isLegacyVariant(
  variant: ButtonVariant,
): variant is LegacyButtonVariant {
  return variant in LEGACY_VARIANT_MAP;
}

function isLegacySize(size: ButtonSize): size is LegacyButtonSize {
  return size in LEGACY_SIZE_MAP;
}

export function resolveButtonVariant(
  variant?: ButtonVariant,
): ShadcnButtonVariant {
  if (!variant) return "outline";
  if (isLegacyVariant(variant)) return LEGACY_VARIANT_MAP[variant];
  return variant;
}

export function resolveButtonSize(size?: ButtonSize): ShadcnButtonSize {
  if (!size) return "default";
  if (isLegacySize(size)) return LEGACY_SIZE_MAP[size];
  return size;
}

/**
 * Klassen-String für native `<button>`, `<Link>`, `<a>` (Server + Client).
 * Nutzt dieselben shadcn-Varianten wie `<Button>`.
 */
export function buttonClasses(opts?: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  const variant = resolveButtonVariant(opts?.variant);
  const size = resolveButtonSize(opts?.size);
  return cn(buttonVariants({ variant, size, className: opts?.className }));
}
