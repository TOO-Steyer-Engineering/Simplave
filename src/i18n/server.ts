import { cache } from "react";
import { interpolateMessage } from "./interpolate";

export type MessageNode =
  | string
  | number
  | boolean
  | null
  | { [key: string]: MessageNode };

export type Messages = { [key: string]: MessageNode };

export function normalizeLocale(raw: string | null | undefined) {
  const locale = String(raw || "").trim() || "de-AT";
  const lower = locale.toLowerCase();
  return { locale, lower };
}

/**
 * Ermittelt den Sprachencode für loadMessages.
 * Unterstützte Sprachen: de, en, fr, es, it, nl, pl, ru
 */
function getLangCode(locale: string): string {
  const lower = locale.toLowerCase();
  if (lower.startsWith("de")) return "de";
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("es")) return "es";
  if (lower.startsWith("it")) return "it";
  if (lower.startsWith("nl")) return "nl";
  if (lower.startsWith("pl")) return "pl";
  if (lower.startsWith("ru")) return "ru";
  return "en"; // Fallback: pt, cs, etc. → English
}

export const loadMessages = cache(async function loadMessages(locale: string): Promise<Messages> {
  const lang = getLangCode(locale);

  try {
    switch (lang) {
      case "de": {
        const mod = await import("./messages/de");
        return mod.default;
      }
      case "en": {
        const mod = await import("./messages/en");
        return mod.default;
      }
      case "fr": {
        const mod = await import("./messages/fr");
        return mod.default;
      }
      case "es": {
        const mod = await import("./messages/es");
        return mod.default;
      }
      case "it": {
        const mod = await import("./messages/it");
        return mod.default;
      }
      case "nl": {
        const mod = await import("./messages/nl");
        return mod.default;
      }
      case "pl": {
        const mod = await import("./messages/pl");
        return mod.default;
      }
      case "ru": {
        const mod = await import("./messages/ru");
        return mod.default;
      }
      default:
        return (await import("./messages/en")).default;
    }
  } catch {
    return (await import("./messages/en")).default;
  }
});

function getByPath(obj: Messages, key: string): MessageNode | undefined {
  const parts = key.split(".");
  let cur: MessageNode = obj;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in cur) {
      cur = (cur as { [key: string]: MessageNode })[p];
      continue;
    }
    return undefined;
  }
  return cur;
}

export function createTranslator(messages: Messages) {
  return (key: string, vars?: Record<string, string | number>) => {
    const val = getByPath(messages, key);
    if (typeof val !== "string") return key;
    return interpolateMessage(val, vars);
  };
}

/**
 * Resolves effective locale using priority:
 * 1) locale_override cookie (session-only, gesetzt per TopBar-Switcher)
 * 2) profiles.locale des eingeloggten Users (Geraete-uebergreifende Praeferenz)
 * 3) tenant_settings.default_locale
 * 4) runtime default
 * 5) fallback "de"
 */
export const getEffectiveLocale = cache(async function getEffectiveLocale(tenantId?: string): Promise<string> {
  const { readLocaleOverride } = await import("@/app/(main)/actions/localeOverride");
  const override = await readLocaleOverride();
  if (override) return override;

  try {
    const { createOptionalClient } = await import("@/lib/database/server");
    const supabase = await createOptionalClient();

    if (supabase) {
      // 2) Bevorzugte Sprache des eingeloggten Users (geraete-uebergreifend)
      const { data: userRes } = await supabase.auth.getUser();
      const uid = userRes?.user?.id;
      if (uid) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("locale")
          .eq("id", uid)
          .maybeSingle();
        const profileLocale = (profile as { locale?: string } | null)?.locale;
        if (profileLocale && profileLocale.trim()) return profileLocale;
      }
    }

    if (tenantId && supabase) {
      const { data: ts } = await supabase
        .from("tenant_settings")
        .select("default_locale")
        .eq("tenant_id", tenantId)
        .single();
      const def = (ts as { default_locale?: string })?.default_locale;
      if (def && def.trim()) return def;
    }
  } catch {
    // Fall back to the built-in locale if runtime config or DB access is unavailable.
  }

  try {
    const { getRuntimeDefaultLocale } = await import("@/lib/database/runtime.server");
    const runtimeDefault = await getRuntimeDefaultLocale();
    if (runtimeDefault) return runtimeDefault;
  } catch {
    // Runtime config is best-effort; fall through to legacy locale lookup.
  }

  return await getLegacyLocale();
});

const getLegacyLocale = cache(async function getLegacyLocale(): Promise<string> {
  try {
    const { createOptionalClient } = await import("@/lib/database/server");
    const supabase = await createOptionalClient();
    if (!supabase) return "de";
    const locRes = await supabase.rpc("current_locale");
    return typeof locRes.data === "string" && locRes.data.trim() ? locRes.data : "de";
  } catch {
    return "de";
  }
});

/**
 * Returns { t, locale, messages } for a given locale.
 */
export const getServerTranslatorForLocale = cache(async function getServerTranslatorForLocale(locale: string) {
  const messages = await loadMessages(locale);
  const t = createTranslator(messages);
  return { t, locale, messages };
});

/**
 * Convenience helper for Server Components.
 * Returns { t, locale, messages } in one call.
 * Uses getEffectiveLocale when tenantId is provided (main layout).
 *
 * Usage:
 *   const { t, locale, messages } = await getServerTranslator();
 *   // t("common.back")  →  "Zurück" / "Back"
 */
export const getServerTranslator = cache(async function getServerTranslator(tenantId?: string) {
  const effectiveLocale = await getEffectiveLocale(tenantId);
  return getServerTranslatorForLocale(effectiveLocale);
});
