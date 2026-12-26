/** Pfad-Präfix des App-Auth-Reverse-Proxys, hinter dem der Node-RED-Editor sitzt. */
export const NODERED_PROXY_PREFIX = "/api/automations";

/** Basis-URL für relative Editor-Assets (MIT Trailing-Slash — sonst brechen sie). */
export const NODERED_EDITOR_BASE_HREF = `${NODERED_PROXY_PREFIX}/`;

/**
 * Feste Editor-Sprache. Node-REDs Editor lokalisiert sich clientseitig nach
 * `localStorage["editor-language"] || navigator.language`. Ohne gesetzten
 * localStorage-Wert folgt der Editor also der System-/Browsersprache. Da wir
 * bewusst NICHT alle Node-RED-Übersetzungen pflegen wollen, erzwingen wir eine
 * konsistente englische Oberfläche (siehe `injectNodeRedEditorLanguageLock`).
 */
export const NODERED_FORCED_EDITOR_LANGUAGE = "en-US";

/**
 * Node-REDs Editor-HTML referenziert seine Assets relativ (`vendor/vendor.js`,
 * `red/red.min.js`, …). Hinter dem Auth-Proxy MÜSSEN diese relativen Pfade unter
 * `/api/automations/` aufgelöst werden. Die globale No-Trailing-Slash-Policy der
 * App (`next.config` redirect `/:path+/ → /:path+`) entfernt jedoch den Slash aus
 * der iframe-URL `/api/automations/` → das Dokument liegt auf `/api/automations`,
 * relative Assets landen unter `/api/…` und liefern 404 → grauer, leerer Editor.
 *
 * Ein direkt nach `<head>` injiziertes `<base href="/api/automations/">` macht die
 * Auflösung unabhängig vom tatsächlichen Trailing-Slash der Dokument-URL. Der
 * Tag muss VOR den Asset-Links stehen, deshalb wird er am `<head>`-Anfang statt
 * vor `</head>` eingefügt.
 */
export function injectNodeRedBaseHref(
  html: string,
  baseHref: string = NODERED_EDITOR_BASE_HREF,
): string {
  if (/<base\b/iu.test(html)) return html;
  const tag = `<base href="${baseHref.replace(/"/gu, "&quot;")}">`;
  if (/<head[^>]*>/iu.test(html)) {
    return html.replace(/<head[^>]*>/iu, (match) => `${match}${tag}`);
  }
  return `${tag}${html}`;
}

/**
 * Erzwingt die Editor-Sprache, indem VOR dem Laden von `red.js` der
 * localStorage-Schlüssel gesetzt wird, den Node-RED zur Sprachwahl heranzieht
 * (`localStorage["editor-language"]`). Dadurch ist der Editor systemunabhängig
 * immer Englisch — auch wenn der Nutzer sein Betriebssystem/den Browser auf eine
 * andere Sprache stellt. Das Script wird an den `<head>`-Anfang gesetzt, damit es
 * garantiert vor Node-REDs Bootstrap-Skripten ausgeführt wird.
 *
 * Idempotent: ein bereits vorhandener Marker verhindert doppelte Injektion.
 */
export function injectNodeRedEditorLanguageLock(
  html: string,
  language: string = NODERED_FORCED_EDITOR_LANGUAGE,
): string {
  if (html.includes("data-easyerp-lang-lock")) return html;
  const safeLang = language.replace(/[^a-zA-Z-]/gu, "");
  const tag =
    `<script data-easyerp-lang-lock>try{localStorage.setItem("editor-language",` +
    `"${safeLang}");}catch(e){}</script>`;
  if (/<head[^>]*>/iu.test(html)) {
    return html.replace(/<head[^>]*>/iu, (match) => `${match}${tag}`);
  }
  return `${tag}${html}`;
}

/**
 * Default EasyERP-Markenfarbe — Spiegel von `--theme-brand-primary` in globals.css.
 * Node-RED kennt die App-CSS-Variablen nicht; Fallback, falls das Parent-iframe
 * keine Brand-Variable liefert.
 */
export const NODERED_THEME_BRAND_FALLBACK = "#0ea5e9";

/** Anteil der Markenfarbe im Trigger-Hintergrund (Rest Weiß → heller, lesbar). */
export const NODERED_TRIGGER_BRAND_MIX_PERCENT = 28;

/** Anteil der Markenfarbe in Action-/Status-Hintergrund. */
export const NODERED_ACTION_BRAND_MIX_PERCENT = 42;

/**
 * Färbt die EasyERP-Palette- und Canvas-Nodes in der Mandanten-Themenfarbe.
 *
 * Node-RED setzt Node-Hintergründe aus der Node-Definition und Label-Text fest
 * dunkel (`#333`). Die bisherigen `#2563eb`-Fills sind dafür zu dunkel — vor
 * allem der Trigger. Wir mischen die Brand-Farbe mit Weiß (Trigger am hellsten)
 * und zwingen dunklen Text/Icons, damit Labels lesbar bleiben.
 *
 * Die Brand-Farbe kommt aus `--theme-brand-primary` des Parent-Fensters
 * (gleicher Origin hinter `/api/automations`).
 */
export function injectNodeRedNodeTheme(html: string): string {
  if (html.includes("data-easyerp-node-theme")) return html;
  const tag = buildNodeRedNodeThemeInject();
  if (/<head[^>]*>/iu.test(html)) {
    return html.replace(/<head[^>]*>/iu, (match) => `${match}${tag}`);
  }
  return `${tag}${html}`;
}

function buildNodeRedNodeThemeInject(): string {
  const brand = NODERED_THEME_BRAND_FALLBACK;
  const triggerPct = NODERED_TRIGGER_BRAND_MIX_PERCENT;
  const actionPct = NODERED_ACTION_BRAND_MIX_PERCENT;
  const css =
    `:root{--easyerp-nr-brand:${brand}}` +
    `#red-ui-palette-node-easyerp-trigger{` +
    `background-color:color-mix(in srgb, var(--easyerp-nr-brand) ${triggerPct}%, white)!important;` +
    `color:#171717!important}` +
    `#red-ui-palette-node-easyerp-action,#red-ui-palette-node-easyerp-status{` +
    `background-color:color-mix(in srgb, var(--easyerp-nr-brand) ${actionPct}%, white)!important;` +
    `color:#171717!important}` +
    `[id^="red-ui-palette-node-easyerp-"] .red-ui-palette-icon-fa,` +
    `[id^="red-ui-palette-node-easyerp-"] .fa{` +
    `color:color-mix(in srgb, var(--easyerp-nr-brand) 55%, #171717)!important;` +
    `text-shadow:none!important}`;
  const script =
    `(function(){` +
    `var T=${triggerPct},A=${actionPct},F=${JSON.stringify(brand)};` +
    `function brand(){` +
    `try{var p=window.parent&&window.parent.document&&window.parent.document.documentElement;` +
    `if(!p)return F;` +
    `var v=getComputedStyle(p).getPropertyValue("--theme-brand-primary").trim();` +
    `return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)?v:F;` +
    `}catch(e){return F}}` +
    `function mix(hex,pct){` +
    `var h=hex.replace("#","");` +
    `if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];` +
    `var p=pct/100,q=1-p;` +
    `function m(i){return Math.round(parseInt(h.slice(i,i+2),16)*p+255*q)}` +
    `return "#"+[m(0),m(2),m(4)].map(function(n){return n.toString(16).padStart(2,"0")}).join("")}` +
    `function applyCss(){document.documentElement.style.setProperty("--easyerp-nr-brand",brand())}` +
    `function applyNodes(){` +
    `try{` +
    `if(typeof RED==="undefined"||!RED.nodes||!RED.nodes.getType)return false;` +
    `var b=brand(),colors={"easyerp-trigger":mix(b,T),"easyerp-action":mix(b,A),"easyerp-status":mix(b,A)};` +
    `Object.keys(colors).forEach(function(type){var def=RED.nodes.getType(type);if(def)def.color=colors[type]});` +
    `if(RED.view&&typeof RED.view.redraw==="function")RED.view.redraw(true);` +
    `return true` +
    `}catch(e){return false}}` +
    `applyCss();` +
    `var n=0;function poll(){if(applyNodes()||++n>80)return;setTimeout(poll,100)}poll();` +
    `})();`;
  return (
    `<style data-easyerp-node-theme>${css}</style>` +
    `<script data-easyerp-node-theme>${script}</script>`
  );
}

/**
 * Wendet alle Editor-Patches auf das von Node-RED gelieferte HTML an:
 *  1. `<base>` für korrekte relative Asset-Auflösung hinter dem Proxy,
 *  2. Sprach-Lock auf Englisch (systemunabhängig),
 *  3. EasyERP-Node-Farben an die Themenfarbe (Trigger heller).
 */
export function patchNodeRedEditorHtml(html: string): string {
  return injectNodeRedNodeTheme(
    injectNodeRedEditorLanguageLock(injectNodeRedBaseHref(html)),
  );
}
