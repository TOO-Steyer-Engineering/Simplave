/**
 * P5: Changelog index – machine-readable release notes.
 * Locale-aware: loads DE or EN based on locale.
 * de/at/ch → DE; es/fr/it/nl/pl/ru/en → EN.
 * Spec: p5_docs_changelog_minimum_content_and_support_search_upgrade
 */

import type { ChangelogEntry } from "./types";
import { loadChangelog } from "./loadChangelog";
import { CHANGELOG_INDEX_DE } from "./de";
import { CHANGELOG_INDEX_EN } from "./en";

/** @deprecated Use getChangelogForLocale instead. Kept for backward compatibility. */
export const CHANGELOG_INDEX: ChangelogEntry[] = CHANGELOG_INDEX_DE;

export const CHANGELOG_MINIMUM_COUNT = 2;

export { loadChangelog };

/**
 * Returns changelog entries for the given locale.
 * de/at/ch → German content; all others → English content.
 */
export function getChangelogForLocale(locale: string): ChangelogEntry[] {
  return loadChangelog(locale);
}
