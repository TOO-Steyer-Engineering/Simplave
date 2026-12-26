/**
 * Changelog entry type – shared across locales
 */

export interface ChangelogEntry {
  version: string;
  date: string;
  highlights: string[];
  breaking_changes: string[];
  migration_notes: string[];
}
