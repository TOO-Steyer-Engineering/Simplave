# Historische Migrationen

Dieser Ordner ist **nicht** die Schema-Quelle. Der Installer liest ausschließlich [`database/migrations/`](../migrations/).

Die Dateien hier sind der Stand vor dem Squash vom 2026-08-25 (`20260826000000_schema_baseline.sql`). Sie bleiben als Referenz und für Teilstände, die noch nicht alle Versionen aus `baseline.manifest.json` haben.

Neue Schema-Änderungen gehören nach `database/migrations/` mit einem Timestamp **nach** `20260826000000`.
