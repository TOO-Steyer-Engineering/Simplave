# Stempeluhr: Timestamp-Zeiterfassung mit Projektsegmenten

Stand: 2026-07-06

## Zielbild

Live-Zeiterfassung per Kommen/Gehen-Stempelung mit Zwischenerfassung für
Projektarbeiten. Zeit, die keinem Projekt zugeordnet ist, wird **zuerst auf
Intern gebucht** und kann nachträglich einem Projekt zugeordnet werden.
Der Tagesabschluss aggregiert in die bestehende tagesbasierte Zeiterfassung
(`public.hr_core_time_entries`), sodass Genehmigung, Überstundenkonten und
Payroll unverändert weiterlaufen.

## Datenmodell

Migration: `database/migrations/20260705100000_hr_punch_clock_work_sessions.sql`

- `public.hr_core_work_sessions` — eine Zeile pro Kommen..Gehen-Spanne
  (`started_at`/`ended_at` als `timestamptz`, `work_date`, `status`
  OPEN → CLOSED → BOOKED, `break_minutes` beim Ausstempeln berechnet).
  Partieller Unique-Index: max. eine offene Session pro Mitarbeiter.
- `public.hr_core_work_session_segments` — lückenlose Segmente innerhalb
  einer Session: `INTERNAL` (kein Projekt), `PROJECT` (`project_id`),
  `BREAK`. Max. ein offenes Segment pro Session.

RLS wie bei `hr_core_time_entries`: eigene Zeilen über
`hr_core_employees.user_id = auth.uid()` oder Mandantenzugriff über
`tenant_id = public.current_tenant_id()`.

## RPC-Funktionen (SECURITY INVOKER, RLS greift)

| Funktion | Zweck |
|---|---|
| `hr_punch_status(employee)` | Offene Session + offenes Segment |
| `hr_punch_clock_in(employee, project?)` | Einstempeln, erstes Segment (Intern oder Projekt) |
| `hr_punch_switch_segment(employee, type, project?, note?)` | Zwischenerfassung: Segmentwechsel (Projekt/Intern/Pause) |
| `hr_punch_clock_out(employee)` | Ausstempeln, Pausenminuten auf Session verdichten |
| `hr_punch_book_day(employee, date)` | Tagesabschluss: Upsert in `hr_core_time_entries` (überspringt genehmigte Einträge), Sessions → BOOKED |
| `hr_punch_reassign_segment(segment, project)` | Nachträgliche Umbuchung Intern ↔ Projekt (nur geschlossene Segmente) |
| `hr_punch_split_segment(segment, split_at)` | Teilt ein geschlossenes Segment am Zeitpunkt in zwei separat umbuchbare Teile |
| `hr_punch_today(employee)` | Aktuelles Arbeitsdatum in der Mandanten-Zeitzone |
| `hr_tenant_timezone(tenant)` | Effektive IANA-Zeitzone des Mandanten (Fallback Europe/Berlin, auch bei ungültigem Wert) |

Fehlercodes als Exception-Messages: `PUNCH_ALREADY_CLOCKED_IN`,
`PUNCH_NOT_CLOCKED_IN`, `PUNCH_SESSION_STILL_OPEN`, `PUNCH_NOTHING_TO_BOOK`,
`PUNCH_SEGMENT_NOT_REASSIGNABLE`, `PUNCH_SEGMENT_NOT_SPLITTABLE`,
`PUNCH_SPLIT_OUT_OF_RANGE`, `PUNCH_EMPLOYEE_NOT_FOUND` — die UI mappt sie
auf i18n-Texte.

## Mandanten-Zeitzone

Migration: `database/migrations/20260706100000_hr_punch_timezone_and_segment_split.sql`

`tenant_settings.timezone` (IANA, Default `Europe/Berlin`) wird vom Admin
unter **Einstellungen → Sprache & Region → Regionale Formate** gepflegt
(`RegionalFormatsForm`, serverseitige Validierung über Intl in
`regional-actions.ts`). Die Stempeluhr leitet daraus die Arbeitstag-Grenze
ab (`work_date` beim Einstempeln, Start-/Endzeiten beim Buchen); die
Client-UI holt das aktuelle Arbeitsdatum über `hr_punch_today` statt der
Geräteuhr.

## UI

- **Mitarbeiter (mobiloptimiert):** `/dashboard/self-service/timetracking`
  (`PunchClockClient.tsx`) — große Stempel-Buttons, Projekt-Chips für den
  Wechsel, Pause, Live-Timer, Tagesübersicht (Gesamt/Intern/Pause, je
  Projekt), Timeline, „Tag abschließen & buchen".
- **HR:** `/dashboard/hr/hr-plus-timetracking`, Ansicht „Interne Zeiten"
  (`InternalTimesSection.tsx`) — monatsgefilterte Liste aller internen
  Segmente im Mandanten mit Projekt-Umbuchung und Aufteilen eines
  Zeitblocks an einem frei wählbaren Zeitpunkt (beide Teile danach
  separat umbuchbar).

## Bewusste Entscheidungen / Grenzen

- Projektdetail lebt in den Segmenten; `hr_core_time_entries` trägt nur die
  Tagessumme (Unique-Constraint ein Eintrag pro Mitarbeiter/Tag bleibt).
- `work_date` wird beim Einstempeln in der Mandanten-Zeitzone bestimmt;
  Nachtschichten über Mitternacht bleiben auf dem Einstempel-Tag.
- Bereits genehmigte Tageseinträge werden beim erneuten Buchen nicht
  überschrieben.

## i18n

Keys: `selfService.punch.*` und
`dashboard.personnel.hrPlus.timetracking.internalTimes.*` in allen 8
Basissprachen (de, en, es, fr, it, nl, pl, ru).
