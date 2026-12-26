/**
 * Changelog loader – locale-aware.
 * Uses getContentLocale: de/at/ch → DE content; others → EN content.
 */

import type { ChangelogEntry } from "./types";
import { getContentLocale } from "@/i18n/getLocaleFallback";
import { CHANGELOG_INDEX_DE } from "./de";
import { CHANGELOG_INDEX_EN } from "./en";

/**
 * Loads changelog entries for the given locale.
 * de/at/ch → German; es/fr/it/nl/pl/ru/en → English.
 */
export function loadChangelog(locale?: string): ChangelogEntry[] {
  const contentLocale = getContentLocale(locale ?? "en");
  return contentLocale === "de" ? CHANGELOG_INDEX_DE : CHANGELOG_INDEX_EN;
}
