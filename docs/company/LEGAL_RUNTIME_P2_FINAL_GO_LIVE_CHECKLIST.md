# Legal Runtime – P2.Final Go-Live / Release Readiness Checkliste

**Scope:** Gesamter Legal-Runtime-Block (P2.1–P2.16 + P2.Final), produktionsnaher Einsatz.

## Build & Qualität

- [ ] `npm run build` erfolgreich (ohne TypeScript-Fehler).
- [ ] Relevante Vitest-Suites für Legal inkl. P2.Final-Tests grün (`npx vitest run src/lib/legal/__tests__/legal-p2f-*.test.ts`).
- [ ] ESLint für geänderte Bereiche ohne neue Blocker.

## Datenbank & Migrationen

- [ ] Alle Legal-Migrationen auf Ziel-Umgebung angewendet (`supabase db push` / CI).
- [ ] Keine doppelten oder widersprüchlichen Migrationstimestamps im Repo.
- [ ] RLS/Policies für `legal.*` und öffentliche Lesepfade verifiziert (keine unbeabsichtigten Leaks).

## i18n

- [ ] Neue UI-Strings für **de, en, es, fr, it, nl, pl, ru** vorhanden (Legal Settings / P2.Final-Keys).
- [ ] Keine doppelten Message-Keys in Locale-Dateien.

## Funktionale Kernpfade

- [ ] Tenant Legal Runtime (`/settings/tenant/legal-runtime`): Overview, Policy, Queue, Snapshots, SLA.
- [ ] Legal Admin Hub (`/settings/legal/admin`) inkl. **Operations & diagnostics** (`/settings/legal/admin/operations-diagnostics`).
- [ ] Queue: Filter, gespeicherte Ansichten, Spaltenlayout, Schnellfilter (Meine Fälle / Unzugewiesen / Überfällig / Eskaliert).
- [ ] Evidence-Export: Dateiname lesbar & stabil; JSON-Payload-Semantik unverändert.

## Guards & Berechtigungen

- [ ] Server Actions mit `legal.admin` konsistent; ohne Berechtigung keine Daten aus Support-/Diagnose-Endpunkten.
- [ ] Diagnose-Seite: nur aggregierte Signale; Aktivierungs-Timeline **ohne** `performed_by`/Identitäten.

## Ops / Support

- [ ] Runbooks: `docs/company/LEGAL_RUNTIME_P2_FINAL_HANDOVER.md` gelesen.
- [ ] Bekannte bewusste Nicht-Umsetzungen: `docs/company/LEGAL_RUNTIME_P2_FINAL_DEFERRED.md`.

## Monitoring (betrieblich)

- [ ] Runtime Health Admin genutzt für kritische Konfigurationslücken.
- [ ] Operations Diagnostics für erste Ursachenanalyse (Queue, Automation, Audit-Zähler).

---

**Intern / optional:** Zusätzliche Komfortfunktionen sind dokumentiert; sie blockieren Go-Live nicht, sofern Must-haves erfüllt sind.
