import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { OVERVIEW_MODULE_FOOTER_CLASS, OVERVIEW_PANEL_CLASS } from "@/lib/ui/overview-dashboard-patterns";

type ModuleVariant = "snapshot" | "movement";

const shellClass: Record<ModuleVariant, string> = {
  snapshot: OVERVIEW_PANEL_CLASS,
  movement: OVERVIEW_PANEL_CLASS,
};

/**
 * Einheitliche Modul-Hülle für Central Steering (AR/AP vs. Bewegungsmodule).
 */
export function CentralSteeringModuleShell({
  variant,
  title,
  titleAccessory,
  description,
  scopeHint,
  scopeHintTone = "neutral",
  dense = false,
  stretch = false,
  children,
  footer,
}: {
  variant: ModuleVariant;
  title: string;
  titleAccessory?: ReactNode;
  description: string;
  scopeHint?: string;
  scopeHintTone?: "neutral" | "warning";
  /** Kompakte Darstellung in Grids — Scope als Text, kein Alert-Kasten. */
  dense?: boolean;
  /** Volle Höhe in Stretch-Grids (Bewegungsmodule). */
  stretch?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const scopeClasses = dense
    ? "text-xs leading-relaxed text-muted-foreground"
    : scopeHintTone === "warning"
      ? "ui-alert-warning py-2 text-xs"
      : "ui-section-muted px-2 py-1.5 text-xs text-muted-foreground";

  return (
    <section className={cn(shellClass[variant], stretch && "h-full min-h-0")}>
      <header className="shrink-0 space-y-1 border-b border-[var(--shell-border-subtle)] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
          {titleAccessory ? <div className="shrink-0">{titleAccessory}</div> : null}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        {scopeHint ? <p className={cn(dense ? "mt-1" : "mt-2 rounded-[5px]", scopeClasses)}>{scopeHint}</p> : null}
      </header>
      <div className={cn("flex min-h-0 flex-col", stretch && "flex-1")}>{children}</div>
      {footer ? (
        <footer className={OVERVIEW_MODULE_FOOTER_CLASS}>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">{footer}</div>
        </footer>
      ) : null}
    </section>
  );
}
