"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type InstallerTerminalLogProps = {
  title: string;
  subtitle?: string;
  lines: string[];
  active?: boolean;
  className?: string;
  /** Im Dialog-Vollbild verbleibende Höhe nutzen (Parent: Flex-Spalte). */
  fillAvailableHeight?: boolean;
};

export function InstallerTerminalLog({
  title,
  subtitle,
  lines,
  active = false,
  className,
  fillAvailableHeight = false,
}: InstallerTerminalLogProps) {
  const logRef = React.useRef<HTMLDivElement | null>(null);

  const lastLine = lines.length > 0 ? lines[lines.length - 1] : "";

  React.useEffect(() => {
    if (!logRef.current) return;
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lines.length, lastLine, active]);

  if (!active && lines.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        className,
        fillAvailableHeight &&
          "flex min-h-0 flex-col group-data-[fullscreen=true]/dialog:min-h-0 group-data-[fullscreen=true]/dialog:flex-1",
      )}
    >
      <div className="flex shrink-0 items-center justify-between text-xs text-[var(--shell-text-secondary)]">
        <span className="font-semibold uppercase tracking-[0.16em]">{title}</span>
        {subtitle ? <span className="text-[var(--shell-text-muted)]">{subtitle}</span> : null}
      </div>
      <div
        ref={logRef}
        className={cn(
          "mt-2 overflow-auto rounded-lg border border-slate-800 bg-[#0b1220] px-4 py-3 font-mono text-xs leading-6 text-slate-100",
          fillAvailableHeight
            ? "min-h-[8rem] max-h-56 group-data-[fullscreen=true]/dialog:min-h-0 group-data-[fullscreen=true]/dialog:max-h-none group-data-[fullscreen=true]/dialog:flex-1"
            : "max-h-56",
        )}
      >
        {lines.length === 0 ? (
          <p className="text-[var(--shell-text-muted)]">…</p>
        ) : (
          lines.map((line, index) => (
            <p key={index} className="whitespace-pre-wrap break-words text-[var(--status-ok)]/90">
              {line}
            </p>
          ))
        )}
      </div>
    </div>
  );
}
