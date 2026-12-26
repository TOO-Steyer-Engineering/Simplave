export const APP_THEME_STORAGE_KEY = "easyerp.theme";

export type AppColorScheme = "light" | "dark";

/** Standard ohne gespeicherte Nutzerwahl — immer Hellmodus (kein OS-Fallback). */
export const DEFAULT_APP_COLOR_SCHEME: AppColorScheme = "light";

export function readStoredColorScheme(): AppColorScheme | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    return stored === "dark" || stored === "light" ? stored : null;
  } catch {
    return null;
  }
}

export function resolveColorScheme(stored: AppColorScheme | null): AppColorScheme {
  return stored ?? DEFAULT_APP_COLOR_SCHEME;
}

/** Login/Setup sind immer die dunkle Installer-Fläche, unabhängig vom App-Theme. */
export const INSTALLER_CHROME_COLOR = "#020610";

/**
 * iOS färbt Statusleiste und den Streifen am Home-Indikator mit `theme-color`.
 * Die Meta-Tags folgen sonst `prefers-color-scheme`, die App aber der Klasse
 * `html.dark` — dann sitzt eine fremde Farbe über dem Hintergrund.
 */
export function syncThemeColorMeta(scheme: AppColorScheme): void {
  if (typeof document === "undefined") return;
  const path = window.location.pathname;
  const installer =
    path === "/auth" || path.startsWith("/auth/") || path.startsWith("/configure");
  const phone = window.matchMedia("(max-width: 767px)").matches;
  const color = installer
    ? INSTALLER_CHROME_COLOR
    : phone
      ? scheme === "dark"
        ? "#000000"
        : "#ffffff"
      : scheme === "dark"
        ? "#161b21"
        : "#f2f2f3";
  document.querySelectorAll('meta[name="theme-color"]').forEach((node) => {
    node.setAttribute("content", color);
    node.removeAttribute("media");
  });
}

export function applyColorSchemeToDocument(scheme: AppColorScheme): void {
  document.documentElement.classList.toggle("dark", scheme === "dark");
  syncThemeColorMeta(scheme);
}

export function writeColorSchemeCookie(scheme: AppColorScheme): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? ";secure" : "";
  document.cookie = `${APP_THEME_STORAGE_KEY}=${scheme};path=/;max-age=31536000;samesite=lax${secure}`;
}

/** Blocking-Script fuer Root-Layout: gespeichertes Theme vor erstem Paint. */
export function colorSchemeInitScript(): string {
  return `(function(){try{var t=localStorage.getItem("${APP_THEME_STORAGE_KEY}");var s=t==="dark"?"dark":"light";document.documentElement.classList.toggle("dark",s==="dark");document.cookie="${APP_THEME_STORAGE_KEY}="+s+";path=/;max-age=31536000;samesite=lax"+(location.protocol==="https:"?";secure":"");var p=location.pathname;var installer=p==="/auth"||p.indexOf("/auth/")===0||p.indexOf("/configure")===0;var phone=matchMedia("(max-width: 767px)").matches;var c=installer?"${INSTALLER_CHROME_COLOR}":phone?(s==="dark"?"#000000":"#ffffff"):(s==="dark"?"#161b21":"#f2f2f3");document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c);m.removeAttribute("media")})}catch(e){}})();`;
}
