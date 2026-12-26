# HR Employees CSV Export/Import

Diese Dokumentation beschreibt die CSV-Endpunkte und das Import-Verhalten für **Employees (HR Core)**.

## Endpunkte

- **Standard CSV Export**: `GET /dashboard/hr/employees/export.csv`
- **Excel-DE CSV Export**: `GET /dashboard/hr/employees/export-excel.csv`
- **CSV Template (Standard)**: `GET /dashboard/hr/employees/template.csv`
- **CSV Template (Excel-DE)**: `GET /dashboard/hr/employees/template-excel.csv`
- **CSV Import UI**: `/dashboard/hr/employees/import`

## Rechte / Zugriff

### Export
Export ist erlaubt für Rollen:
- `admin`
- `hr`
- `office`

(Prüfung über `user_roles -> roles(name)`)

### Import
Import ist erlaubt für Rollen:
- `admin`
- `hr`

## Spalten (Header)

Gilt für Template, Export und Import:

- `employee_number` (Pflicht)
- `first_name` (Pflicht)
- `last_name` (Pflicht)
- `job_title` (Berufsbezeichnung)
- `email`
- `work_email`
- `phone`
- `department_name`
- `location_name`
- `manager_employee_number`
- `status`
- `is_active`

## CSV Formate

### 1) Standard-CSV (export.csv)
- Separator: `,`
- Encoding: UTF-8 (ohne BOM)
- Line Endings: LF
- Ziel: normales CSV

### 2) Excel-DE CSV (export-excel.csv)
- Separator: `;`
- Encoding: UTF-8 **mit BOM**
- Line Endings: CRLF
- Ziel: Excel (DE) öffnet sauber ohne Spalten-/Encoding-Probleme

## Import-Verhalten

### Semikolon-CSV (Excel-DE)
- Import akzeptiert Semikolon-Dateien (Excel-DE) **und** normale Komma-CSVs.

### Required / Validierung
- Pflichtfelder: `employee_number`, `first_name`, `last_name`
- `employee_number` darf innerhalb der Datei nicht doppelt vorkommen (sonst Issue)
- `manager_employee_number`: muss **bereits existieren** (wird nicht automatisch angelegt)

### Department/Location Auto-Create
Wenn `department_name` bzw. `location_name` gesetzt ist und der Name nicht existiert:
- Preview markiert als `WILL_CREATE`
- Apply legt Department/Location an (einmalig pro Name), dann wird der Employee referenziert

### is_active
Eingaben werden so interpretiert:
- `1`, `true`, `yes`, `ja` => `true`
- `0`, `false`, `no`, `nein` => `false`
- leer => `null` (bei Apply wird dann `true` als Default verwendet)
- sonst => Issue „is_active ungültig …“

### status
- Default im Preview: `ACTIVE`
- Apply nutzt `status` aus CSV oder `ACTIVE` falls leer

### Upsert
- Apply upsertet Employees mit `onConflict: tenant_id,employee_number`

## Technischer Hinweis: Manager Lookup im Export

PostgREST kann Self-Join-Beziehungen je nach Schema-Cache/Relation nicht immer korrekt auflösen.
Daher wird im Export:
1) Employees laden (inkl. `manager_employee_id`)
2) Manager-Nummern in zweitem Query via `IN (managerIds)` auflösen

## Smoke-Tests

### A) Export Smoke-Test (Standard + Excel-DE Eigenschaften)

**Standard**
- Kein BOM
- Komma `,`
- LF

**Excel-DE**
- BOM
- Semikolon `;`
- CRLF

