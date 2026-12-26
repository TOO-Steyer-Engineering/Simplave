import type { SupabaseClient } from "@supabase/supabase-js";

import type { RetentionRule } from "./retention";
import type { BackupSchedule } from "./schedule";

export type BackupSettings = BackupSchedule &
  RetentionRule & {
    targetKind: "local";
    targetPath: string | null;
  };

export const BACKUP_SETTINGS_DEFAULT: BackupSettings = {
  enabled: false,
  frequency: "daily",
  timeOfDay: "03:00",
  weekday: null,
  targetKind: "local",
  targetPath: null,
  keepCount: 7,
  keepDays: 30,
};

/** "03:00:00" aus Postgres → "03:00" für die Oberfläche. */
function normalizeTimeOfDay(value: unknown): string {
  if (typeof value !== "string") return BACKUP_SETTINGS_DEFAULT.timeOfDay;
  const [h, m] = value.split(":");
  if (!h || !m) return BACKUP_SETTINGS_DEFAULT.timeOfDay;
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

/**
 * Zwei Fälle liefern beide "keine Daten" und müssen unterschieden werden:
 * - Kein Datenbankfehler, aber noch keine Zeile vorhanden (Zustand vor der
 *   ersten Einrichtung) → normal, bleibt stumm, Standardwerte gelten.
 * - Ein Datenbankfehler (abgelehnte Zugriffsregel, Verbindungsabbruch, noch
 *   nicht eingespielte Migration) → kein normaler Zustand. Muss protokolliert
 *   werden, sonst sieht ein echter Lesefehler für Administrator und
 *   Oberfläche exakt so aus wie „Automatik ist ausgeschaltet". Trotzdem
 *   werden auch hier die Standardwerte zurückgegeben, damit die Seite nicht
 *   abstürzt.
 */
export async function loadBackupSettings(supabase: SupabaseClient): Promise<BackupSettings> {
  const { data, error } = await supabase
    .from("backup_settings")
    .select("enabled, frequency, time_of_day, weekday, target_kind, target_path, keep_count, keep_days")
    .eq("id", true)
    .maybeSingle();

  if (error) {
    console.warn(
      "Sicherungseinstellungen konnten nicht gelesen werden, es gelten die Standardwerte:",
      error.message,
    );
    return BACKUP_SETTINGS_DEFAULT;
  }

  if (!data) return BACKUP_SETTINGS_DEFAULT;

  return {
    enabled: data.enabled === true,
    frequency: data.frequency === "weekly" ? "weekly" : "daily",
    timeOfDay: normalizeTimeOfDay(data.time_of_day),
    weekday: typeof data.weekday === "number" ? data.weekday : null,
    targetKind: "local",
    targetPath: typeof data.target_path === "string" ? data.target_path : null,
    keepCount: typeof data.keep_count === "number" ? data.keep_count : BACKUP_SETTINGS_DEFAULT.keepCount,
    keepDays: typeof data.keep_days === "number" ? data.keep_days : BACKUP_SETTINGS_DEFAULT.keepDays,
  };
}

export async function saveBackupSettings(
  supabase: SupabaseClient,
  input: BackupSettings,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("backup_settings").upsert(
    {
      id: true,
      enabled: input.enabled,
      frequency: input.frequency,
      time_of_day: `${input.timeOfDay}:00`,
      weekday: input.frequency === "weekly" ? (input.weekday ?? 1) : null,
      target_kind: "local",
      target_path: input.targetPath,
      keep_count: input.keepCount,
      keep_days: input.keepDays,
      updated_at: new Date().toISOString(),
      updated_by: user?.id ?? null,
    },
    { onConflict: "id" },
  );

  if (error) throw new Error(error.message);
}
