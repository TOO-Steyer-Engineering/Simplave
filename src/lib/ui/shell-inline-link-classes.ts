import { cn } from "@/lib/utils";

/** Inline-Links auf Shell-Karten (Dashboard-Widgets, Finance-CTAs): --theme-inline-link. */
export function shellInlineLinkClasses(className?: string): string {
  return cn("ui-shell-inline-link", className);
}
