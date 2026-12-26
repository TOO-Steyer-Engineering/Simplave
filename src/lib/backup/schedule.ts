export type BackupSchedule = {
  enabled: boolean;
  frequency: "daily" | "weekly";
  /** Format "HH:MM" in lokaler Serverzeit. */
  timeOfDay: string;
  /** 0 = Sonntag … 6 = Samstag. Nur bei "weekly" ausgewertet. */
  weekday: number | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_GRACE_MINUTES = 15;
const DEFAULT_WEEKDAY = 1;

/**
 * Parst "HH:MM" in Stunde und Minute.
 * Nicht parsebare Werte (z. B. leerer String, Text ohne Zahl, fehlender
 * Doppelpunkt) fallen auf den Standard 03:00 zurück. Parsebare, aber
 * bereichsverletzende Werte (z. B. "25:99") werden dagegen nicht verworfen,
 * sondern stillschweigend auf den gültigen Bereich geklemmt (Stunde 0–23,
 * Minute 0–59).
 */
function parseTimeOfDay(value: string): { hour: number; minute: number } {
  const [h, m] = value.split(":");
  const hour = Number.parseInt(h ?? "", 10);
  const minute = Number.parseInt(m ?? "", 10);

  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return { hour: 3, minute: 0 };
  }

  return {
    hour: Math.min(23, Math.max(0, hour)),
    minute: Math.min(59, Math.max(0, minute)),
  };
}

function atTimeOnDay(base: Date, hour: number, minute: number): Date {
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    hour,
    minute,
    0,
    0,
  );
}

/**
 * Verschiebt einen Zeitpunkt um eine Anzahl Kalendertage — auf Basis von Jahr/
 * Monat/Tag, nicht in festen Millisekunden. Ein Tag kann durch die
 * Zeitumstellung in Europe/Berlin real 23 oder 25 Stunden haben; feste
 * 24h-Additionen würden den Kalendertag an der Herbst-Umstellung (25 Stunden)
 * nicht sicher vorrücken. `setDate` normalisiert Monats- und Jahreswechsel
 * automatisch korrekt.
 */
function advanceByDays(base: Date, days: number): Date {
  const advanced = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  advanced.setDate(advanced.getDate() + days);
  return advanced;
}

/**
 * Nächster Ausführungszeitpunkt in lokaler Serverzeit, oder null bei
 * abgeschalteter Automatik. Das Ergebnis liegt immer echt in der Zukunft —
 * auch in der Nacht der Zeitumstellung, in der die Zieluhrzeit ausfallen kann.
 */
export function nextDue(
  schedule: BackupSchedule,
  _lastRun: Date | null,
  now: Date,
): Date | null {
  if (!schedule.enabled) return null;

  const { hour, minute } = parseTimeOfDay(schedule.timeOfDay);
  let candidate = atTimeOnDay(now, hour, minute);

  if (schedule.frequency === "weekly") {
    const target = schedule.weekday ?? DEFAULT_WEEKDAY;
    let distance = (target - candidate.getDay() + 7) % 7;
    if (distance === 0 && candidate.getTime() <= now.getTime()) distance = 7;
    candidate = atTimeOnDay(advanceByDays(candidate, distance), hour, minute);
  }

  // Kalendertag-weise vorrücken (nicht in festen Millisekunden — ein Tag kann
  // durch die Zeitumstellung real 23 oder 25 Stunden haben), bis der Termin
  // echt in der Zukunft liegt. Die Sicherheitsobergrenze bleibt als Absicherung
  // gegen unvorhergesehene Fälle bestehen, ist im Normalfall nach dieser
  // Umstellung auf Kalendertage aber nach ein bis zwei Durchläufen erreicht.
  const stepDays = schedule.frequency === "weekly" ? 7 : 1;
  let safeguard = 0;
  while (candidate.getTime() <= now.getTime() && safeguard < 400) {
    candidate = atTimeOnDay(advanceByDays(candidate, stepDays), hour, minute);
    safeguard += 1;
  }

  return candidate;
}

/**
 * Ist eine Sicherung überfällig? Berücksichtigt eine Karenzzeit, damit ein
 * Serverstart kurz nach dem Termin nicht sofort einen Lauf auslöst.
 */
export function isDue(
  schedule: BackupSchedule,
  lastRun: Date | null,
  now: Date,
  graceMinutes: number = DEFAULT_GRACE_MINUTES,
): boolean {
  if (!schedule.enabled) return false;

  // Bei "weekly" ist nur der konfigurierte Wochentag fällig — sonst würde ein
  // einmal ausgefallener Lauf die Sicherung an jedem beliebigen Wochentag
  // erneut auslösen, sobald das 7-Tage-Intervall überschritten ist.
  if (schedule.frequency === "weekly") {
    const target = schedule.weekday ?? DEFAULT_WEEKDAY;
    if (now.getDay() !== target) return false;
  }

  const interval = schedule.frequency === "weekly" ? 7 * MS_PER_DAY : MS_PER_DAY;
  const { hour, minute } = parseTimeOfDay(schedule.timeOfDay);
  const todaysDueTime = atTimeOnDay(now, hour, minute);

  const timeHasPassed =
    now.getTime() >= todaysDueTime.getTime() + graceMinutes * 60 * 1000;

  if (lastRun == null) return timeHasPassed;

  const sinceLastRun = now.getTime() - lastRun.getTime();
  return sinceLastRun >= interval && timeHasPassed;
}

/**
 * Ist eine Sicherung überfällig — unabhängig vom Wochentag?
 *
 * `isDue` beantwortet „läuft jetzt an?" und ist deshalb bei „weekly" bewusst
 * an den konfigurierten Wochentag gebunden — sonst würde der Zeitgeber die
 * Sicherung an jedem beliebigen Wochentag erneut auslösen. Die Oberfläche
 * stellt aber eine andere Frage: „fehlt eine Sicherung schon zu lange?" Diese
 * Funktion prüft dafür ausschließlich, ob seit dem letzten Lauf mehr als ein
 * Intervall vergangen ist — an jedem Tag, nicht nur am Zieltag. Ohne
 * Vorgänger gilt derselbe Maßstab wie bei täglicher Häufigkeit: überfällig,
 * sobald der heutige Zieltermin samt Karenzzeit verstrichen ist.
 */
export function isOverdue(
  schedule: BackupSchedule,
  lastRun: Date | null,
  now: Date,
): boolean {
  if (!schedule.enabled) return false;

  const interval = schedule.frequency === "weekly" ? 7 * MS_PER_DAY : MS_PER_DAY;

  if (lastRun == null) {
    const { hour, minute } = parseTimeOfDay(schedule.timeOfDay);
    const todaysDueTime = atTimeOnDay(now, hour, minute);
    return now.getTime() >= todaysDueTime.getTime() + DEFAULT_GRACE_MINUTES * 60 * 1000;
  }

  return now.getTime() - lastRun.getTime() > interval;
}
