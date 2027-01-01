/**
 * Erlaubte Rücksprungadressen für Claude-Clients: https überall, http nur auf dem eigenen
 * Rechner (Claude Code und Claude Desktop starten dafür einen lokalen Port).
 */
export function isAllowedRedirectUri(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol !== "http:") return false;
  return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
}
