# Finance Document Rollout Decisions (D43)

**Version:** 2026-03-09

## Geschlossene Gaps

| # | Touchpoint | Gap | Maßnahme | Status |
|---|-----------|-----|----------|--------|
| 1 | Finance Audit Page | Rollen-Check statt Permission-Guard | → `requireFinanceRead(supabase)` | ✅ |
| 2 | Finance Outbound Page | Rollen-Check statt Permission-Guard | → `requireFinanceRead(supabase)` | ✅ |
| 3 | Finance Sequences Page | Rollen-Check statt Permission-Guard | → `requireFinanceRead(supabase)` | ✅ |

## Bewusst beibehalten (keine Änderung)

| Touchpoint | Entscheidung | Begründung |
|-----------|-------------|------------|
| Invoice PDF Export (eigene pdf-lib Logik) | Beibehalten | Funktioniert über `getSnapshotOrEffectiveContext`, konsistent mit Snapshot-Regeln. Template-Pipeline-Integration ist ein zukünftiges Enhancement. |
| Invoice Mailto Route (lokale BCC/Log-Logik) | Beibehalten | Legacy-Flow funktioniert. Mail-Handoff-Integration kommt bei Provider-Aktivierung. |
| Invoice/Offer Detail CRUD Actions (kein Execution-Flow) | Beibehalten | `getDocumentExecutionDecision` ist bereit, wird bei UI-Button-Hardening aktiviert. |
| Fehlender Offer PDF Export | Beibehalten als Gap | Kein bestehender Route – Neuerstellung ist Enhancement, nicht Gap-Closure. |
| Plus Invoices (Abo-Rechnungen) | Nicht anwendbar | Separates Billing-System, nicht Finance-Dokumente. |
| Projects Rechnungsvorschläge | Nicht anwendbar | Platzhalter "Coming Soon". |
| Finance Invoicing Settings | Nicht anwendbar | Platzhalter "Coming Soon". |

## Geänderte Dateien

| Datei | Änderung |
|-------|---------|
| `src/app/(main)/dashboard/finance/finance-core-audit/page.tsx` | Rollen-Check → `requireFinanceRead` |
| `src/app/(main)/dashboard/finance/finance-plus-outbound/page.tsx` | Rollen-Check → `requireFinanceRead` |
| `src/app/(main)/settings/modules/finance/sequences/page.tsx` | Rollen-Check → `requireFinanceRead` |

## Plattform-Nutzungsstand nach D43

- **Invoice Detail:** Vollständig (Timeline, Delivery, Handoff, Meta, Permissions)
- **Offer Detail:** Vollständig (Timeline, Delivery, Handoff, Meta, Permissions)
- **Admin/Audit:** Permission-hardened
- **Outbound:** Permission-hardened
- **Export Routes:** Permission-gesichert via `requireAnyPermissionOr403`
- **PDF Export:** Snapshot-basiert, funktional korrekt
