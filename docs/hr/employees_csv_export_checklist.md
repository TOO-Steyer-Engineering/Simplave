# Employees CSV Export – Checkliste (Smoke Test)

## UI
- `/dashboard/hr/employees` zeigt zwei Buttons:
  - `CSV Export` → `/dashboard/hr/employees/export.csv`
  - `CSV Export (Excel-DE)` → `/dashboard/hr/employees/export-excel.csv`

## Permissions
- Export erlaubt nur für Rollen: `admin`, `hr`, `office`
- Sonst: `403 Forbidden`

## Format-Checks (IST)
### Standard CSV
- Header exakt:
  `employee_number,first_name,last_name,email,work_email,phone,department_name,location_name,manager_employee_number,status,is_active`
- Delimiter: `,`
- Encoding: UTF-8 ohne BOM
- Line endings: `\n`

### Excel-DE CSV
- Header exakt:
  `employee_number;first_name;last_name;email;work_email;phone;department_name;location_name;manager_employee_number;status;is_active`
- Delimiter: `;`
- Encoding: UTF-8 **mit** BOM
- Line endings: `\r\n`

## Daten
- Mindestens 1 Datenzeile vorhanden.
- `employee_number` befüllt (für Imports/Manager-Mapping relevant).
- `manager_employee_number` wird aus `manager_employee_id` korrekt aufgelöst (2. Query + Map).
