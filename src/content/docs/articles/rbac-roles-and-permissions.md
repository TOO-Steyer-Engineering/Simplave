# Rollen und Berechtigungen (RBAC)

**Überblick:** Easy_ERP nutzt rollenbasierte Zugriffssteuerung (RBAC). Jeder Benutzer erhält eine oder mehrere Rollen; daraus ergeben sich Lese-, Schreib- und Verwaltungsrechte in den Modulen. Individuelle Ausnahmen pro Benutzer sind möglich.

## Standard-Rollen

| Rolle | Kurzbeschreibung |
| --- | --- |
| **admin** | Vollzugriff inkl. Benutzerverwaltung (`roles.manage`) |
| **gf** | Geschäftsführung |
| **hr** | Personalwesen |
| **finance** | Finanzen |
| **office** | Büro/Verwaltung |
| **project_lead** | Projektleiter |
| **site_manager** | Standortleiter |
| **employee** | Mitarbeiter |

Zusätzlich können Mandanten **eigene Rollen** anlegen (siehe Benutzer- und Zugriffsverwaltung).

## Wo verwalten?

**Benutzer, Rollen und Rechte:** [Einstellungen → Zugriff](articles/settings-access-user-admin.md)

Ausführliche Schritt-für-Schritt-Anleitung zu allen Registerkarten (Konto, Rollen, Sicherheit, Protokoll): [Benutzer- und Zugriffsverwaltung](articles/settings-access-user-admin.md)

## Berechtigungsebenen

Jedes Modul kennt drei Stufen:

- **Lesen** — Daten einsehen
- **Schreiben** — Daten anlegen und ändern
- **Verwalten** — erweiterte Verwaltungsfunktionen

Die tabellarische Referenz aller Rollen und Module: [RBAC – Berechtigungsmatrix](articles/rbac-permissions-matrix.md).

## Siehe auch

- [Benutzer- und Zugriffsverwaltung](articles/settings-access-user-admin.md)
- [RBAC – Berechtigungsmatrix](articles/rbac-permissions-matrix.md)
- [Erste Schritte – Einrichtung](articles/getting-started-setup.md)
