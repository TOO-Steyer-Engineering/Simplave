import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Inhalts-Wrapper unter dem Vertical Tree (PG-02, PG-08).
 * Einheitliche vertikale Rhythmik zwischen Header und Sections — aligned mit Overview-Dashboards.
 */
export function TreePageMain({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("tree-page-main flex min-h-0 flex-col gap-4", className)}>{children}</div>
  );
}
