"use server";

import { cookies } from "next/headers";

const ALLOWED_LOCALES = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"] as const;
type AllowedLocale = (typeof ALLOWED_LOCALES)[number];

const COOKIE_NAME = "locale_override";

/**
 * Standard-Regionscode pro Sprache. Wird beim Persistieren von `profiles.locale`
 * verwendet, damit Datumsformate/Zahlenformatierung deterministisch sind.
 */
const FULL_LOCALE_BY_LANG: Record<AllowedLocale, string> = {
  de: "de-AT",
  en: "en-GB",
  es: "es-ES",
  it: "it-IT",
  nl: "nl-NL",
  ru: "ru-RU",
  pl: "pl-PL",
  fr: "fr-FR",
};

function coerceLocale(input: string): AllowedLocale {
  return (ALLOWED_LOCALES as readonly string[]).includes(input) ? (input as AllowedLocale) : "de";
}

/**
 * Persistiert die Sprachauswahl pro User in `profiles.locale` (Best-Effort).
 * Schluckt alle Fehler bewusst: Falls die Datenbank nicht erreichbar oder der
 * User nicht eingeloggt ist, soll das Setzen des Cookies trotzdem klappen.
 */
async function persistUserLocale(lang: AllowedLocale): Promise<void> {
  try {
    const { createOptionalClient } = await import("@/lib/database/server");
    const supabase = await createOptionalClient();
    if (!supabase) return;

    const { data: userRes } = await supabase.auth.getUser();
    const uid = userRes?.user?.id;
    if (!uid) return;

    const fullLocale = FULL_LOCALE_BY_LANG[lang];
    await supabase
      .from("profiles")
      .update({ locale: fullLocale })
      .eq("id", uid);
  } catch {
    // Best-Effort: kein DB-Zugriff, dann nur Cookie.
  }
}

/**
 * Setzt den Sprach-Override fuer den aktuellen User. Schreibt zusaetzlich
 * `profiles.locale`, damit die Auswahl auch nach Logout/Login auf anderen
 * Geraeten erhalten bleibt. Das Cookie sorgt fuer den sofortigen Wechsel
 * (auch fuer den Public-/Auth-Bereich, wo kein DB-Zugriff geht).
 */
export async function setLocaleOverrideAction(nextLocale: string): Promise<void> {
  const locale = coerceLocale(nextLocale);
  const store = await cookies();
  store.set(COOKIE_NAME, locale, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });

  await persistUserLocale(locale);
}

/**
 * Clears the locale override cookie (used on logout).
 */
export async function clearLocaleOverrideAction(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

/**
 * Reads the override cookie (returns null if missing/invalid).
 */
export async function readLocaleOverride(): Promise<string | null> {
  const store = await cookies();
  const v = store.get(COOKIE_NAME)?.value;
  if (!v) return null;
  return (ALLOWED_LOCALES as readonly string[]).includes(v) ? v : null;
}
