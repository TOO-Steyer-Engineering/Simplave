import { Routes } from "@/lib/routes";

export function matchesSetupFocusPath(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.replace(/\/$/, "") || "/";
  return path === Routes.dashboard || path === "/onboarding" || path.startsWith("/onboarding/");
}
