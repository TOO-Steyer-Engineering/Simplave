import { Routes } from "@/lib/routes";

export type PhoneWorkView = "full" | "site";

export const PHONE_WORK_VIEW_STORAGE_KEY = "easyerp.phone-work-view";
export const PHONE_WORK_VIEW_CHANGE_EVENT = "easyerp:phone-work-view-change";
/** Gleiche Wahl als Cookie, damit der Server am Handy gleich zur Baustelle leitet. */
export const PHONE_WORK_VIEW_COOKIE = "easyerp_phone_work_view";

/** Cookie an den lokalen Wert angleichen (ein Jahr gültig). */
export function syncPhoneWorkViewCookie(view: PhoneWorkView): void {
  if (typeof document === "undefined") return;
  document.cookie =
    view === "site"
      ? `${PHONE_WORK_VIEW_COOKIE}=site; path=/; max-age=31536000; samesite=lax`
      : `${PHONE_WORK_VIEW_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** Handy (nicht Tablet) anhand des User-Agents, für die Weiterleitung auf dem Server. */
export function isPhoneUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  if (/iPad|Tablet/i.test(userAgent)) return false;
  return /iPhone|iPod|Android.*Mobile|Mobile Safari|Mobi/i.test(userAgent);
}

export function readPhoneWorkView(): PhoneWorkView {
  if (typeof window === "undefined") return "full";
  try {
    return window.localStorage.getItem(PHONE_WORK_VIEW_STORAGE_KEY) === "site" ? "site" : "full";
  } catch {
    return "full";
  }
}

export function writePhoneWorkView(view: PhoneWorkView): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PHONE_WORK_VIEW_STORAGE_KEY, view);
  syncPhoneWorkViewCookie(view);
  window.dispatchEvent(new Event(PHONE_WORK_VIEW_CHANGE_EVENT));
}

export function isSiteFieldPath(pathname: string): boolean {
  return pathname === Routes.site || pathname.startsWith(`${Routes.site}/`);
}
