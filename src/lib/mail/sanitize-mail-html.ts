import DOMPurify from "dompurify";

const FORBID_ATTR = [
  "onerror",
  "onload",
  "onclick",
  "onmouseover",
  "onmouseout",
  "onmousedown",
  "onmouseup",
  "onfocus",
  "onblur",
  "onchange",
  "onsubmit",
  "onkeydown",
  "onkeyup",
  "onkeypress",
  "ondblclick",
  "oncontextmenu",
  "oninput",
  "onpointerdown",
  "onpointerup",
  "srcset",
];

type DomPurifyLike = {
  addHook: (hook: string, cb: (...args: never[]) => void) => void;
  removeHook: (hook: string) => void;
  sanitize: (html: string, config?: Record<string, unknown>) => string;
};

function isDomPurifyInstance(value: unknown): value is DomPurifyLike {
  if (value == null) return false;
  const kind = typeof value;
  if (kind !== "object" && kind !== "function") return false;
  return (
    typeof (value as DomPurifyLike).addHook === "function" &&
    typeof (value as DomPurifyLike).removeHook === "function" &&
    typeof (value as DomPurifyLike).sanitize === "function"
  );
}

/**
 * Webpack/Node liefert DOMPurify oft als Factory oder `{ default: Instanz }`.
 * `addHook` auf der Factory wirft "is not a function".
 */
export function resolveDomPurify(mod: unknown): DomPurifyLike | null {
  const queue: unknown[] = [mod];
  const seen = new Set<unknown>();

  while (queue.length > 0) {
    const current = queue.shift();
    if (current == null || seen.has(current)) continue;
    seen.add(current);

    if (isDomPurifyInstance(current)) return current;

    if (typeof current === "function") {
      const win =
        typeof globalThis === "object" && "window" in globalThis
          ? (globalThis as { window?: Window }).window
          : undefined;
      if (win) {
        try {
          const instance = (current as (window: Window) => unknown)(win);
          if (isDomPurifyInstance(instance)) return instance;
        } catch {
          // Factory braucht ein echtes DOM-Window.
        }
      }
    }

    if (typeof current === "object" && current !== null && "default" in current) {
      queue.push((current as { default: unknown }).default);
    }
  }

  return null;
}

export function sanitizeMailHtml(html: string): string {
  const purify = resolveDomPurify(DOMPurify);
  if (!purify) return html;

  const keepLayoutAttr = (
    _node: Element,
    data: { attrName: string; keepAttr?: boolean; forceKeepAttr?: boolean },
  ) => {
    if (
      data.attrName === "align" ||
      data.attrName === "valign" ||
      data.attrName === "bgcolor" ||
      data.attrName === "background" ||
      data.attrName === "width" ||
      data.attrName === "height" ||
      data.attrName === "cellpadding" ||
      data.attrName === "cellspacing" ||
      data.attrName === "border"
    ) {
      data.keepAttr = true;
      data.forceKeepAttr = true;
    }
  };
  purify.addHook("uponSanitizeAttribute", keepLayoutAttr as (...args: never[]) => void);
  try {
    return purify.sanitize(html, {
      FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "link", "meta"],
      FORBID_ATTR,
      ADD_TAGS: ["center"],
      ADD_ATTR: ["align", "valign", "bgcolor", "background", "width", "height", "cellpadding", "cellspacing", "border"],
      ALLOW_UNKNOWN_PROTOCOLS: false,
      ALLOWED_URI_REGEXP: /^(?:(?:https?|cid|data):)/i,
    });
  } finally {
    purify.removeHook("uponSanitizeAttribute");
  }
}
