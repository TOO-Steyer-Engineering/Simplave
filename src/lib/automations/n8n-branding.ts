/** Pfad-Präfix des App-Auth-Reverse-Proxys (Spiegel von n8n.server). */
const N8N_PROXY_PREFIX = "/api/automations";

/** Virtueller Proxy-Pfad für das Simplave-Icon (Favicon + Sidebar-Logo). */
export const EASYERP_N8N_BRAND_ICON_SEGMENT = "__easyerp__/brand-icon";

export function n8nBrandIconProxyPath(): string {
  return `${N8N_PROXY_PREFIX}/${EASYERP_N8N_BRAND_ICON_SEGMENT}`;
}

export function isN8nBrandIconPath(pathSegments: string[] | undefined): boolean {
  return (pathSegments ?? []).join("/") === EASYERP_N8N_BRAND_ICON_SEGMENT;
}

export function isN8nFaviconAssetPath(relativePath: string): boolean {
  const base = relativePath.toLowerCase().split("/").pop() ?? "";
  return (
    base === "favicon.ico" ||
    base === "favicon.png" ||
    /^favicon-\d+x\d+\.png$/u.test(base)
  );
}

export function injectN8nBrandingHtml(html: string, iconUrl: string): string {
  const inject = buildN8nBrandingInject(iconUrl);
  if (html.includes("</head>")) {
    return html.replace("</head>", `${inject}</head>`);
  }
  if (html.includes("<head>")) {
    return html.replace("<head>", `<head>${inject}`);
  }
  return inject + html;
}

function buildN8nBrandingInject(iconUrl: string): string {
  const safeUrl = iconUrl.replace(/"/gu, "&quot;");
  // Favicon (Browser-Tab) bleibt Simplave. Das Logo oben links im Editor wird
  // hingegen KOMPLETT ausgeblendet – weder das n8n-Logo (Fremdmarke) noch ein
  // ersatzweise eingesetztes Firmenlogo sollen dort erscheinen.
  return `<link rel="icon" href="${safeUrl}" type="image/png" data-easyerp-branding="icon">
<style data-easyerp-branding="logo">
[data-test-id="n8n-logo"] {
  display: none !important;
}
</style>`;
}
