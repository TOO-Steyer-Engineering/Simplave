import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ConfigurePanelShellProps = {
  className?: string;
  embedded?: boolean;
  header: ReactNode;
  status: ReactNode;
  footer: ReactNode;
  afterStatus?: ReactNode;
};

export const INSTALLER_PANEL_SURFACE =
  "w-full min-w-0 rounded-lg border border-border bg-card p-5 text-card-foreground shadow-none sm:p-6";

const PANEL_SURFACE = INSTALLER_PANEL_SURFACE;

const STATUS_BOX =
  "w-full shrink-0 rounded-lg border border-border bg-muted/40 p-3 shadow-none";

const EMBEDDED_STATUS_BOX =
  "w-full shrink-0 rounded-lg border border-white/20 bg-white/92 p-3 text-[var(--shell-text-primary)] shadow-none backdrop-blur-sm";

export function ConfigurePanelShell({
  className,
  embedded = false,
  header,
  status,
  footer,
  afterStatus,
}: ConfigurePanelShellProps) {
  return (
    <section
      className={cn("flex min-h-0 w-full flex-col", !embedded && PANEL_SURFACE, className)}
    >
      <header
        className={cn(
          "flex shrink-0 items-start justify-between gap-4",
          embedded &&
            "[&_h2]:!text-lg [&_h2]:!text-white [&_h3]:!text-white [&_p]:!text-white/90",
        )}
      >
        <div className="min-w-0 flex-1 space-y-1.5">{header}</div>
        {footer ? (
          <div
            className={cn(
              "shrink-0 self-start",
              embedded && "configure-panel-embedded-actions",
            )}
          >
            {footer}
          </div>
        ) : null}
      </header>

      <div className="mt-3 flex shrink-0 flex-col gap-2">
        <div className={embedded ? EMBEDDED_STATUS_BOX : STATUS_BOX}>{status}</div>
        {afterStatus ? <div className="shrink-0">{afterStatus}</div> : null}
      </div>
    </section>
  );
}

export function configureInstallerGridClass(showSplitLayout: boolean): string {
  return showSplitLayout
    ? "grid w-full items-start gap-4 lg:grid-cols-2"
    : "mx-auto grid w-full max-w-3xl grid-cols-1 gap-6";
}
