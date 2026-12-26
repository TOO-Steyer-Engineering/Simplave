# Global Document Operating Model (P28)

**Version:** 2026-03-10

## Dokumenttyp-Ownership

| Dokumenttyp | Fachmodul | Fach-Owner | Technisch |
|------------|-----------|-----------|-----------|
| Offer | Finance | Vertrieb/Office | Finance-Team |
| Invoice | Finance | Buchhaltung | Finance-Team |
| Order | Finance | Einkauf/Vertrieb | Finance-Team |
| Credit Note | Finance | Buchhaltung | Finance-Team |
| Dunning | Finance | Mahnwesen | Finance-Team |
| Delivery Note | Finance | Logistik | Finance-Team |
| HR Contract | HR | Personalabteilung | HR-Team |
| HR Letter | HR | Personalabteilung | HR-Team |
| Project Document | Projects | Projektleitung | Projects-Team |

## Rollen und Berechtigungen

### Erstellen

| Rolle | Finance-Dokumente | HR-Dokumente | Project-Dokumente |
|-------|-------------------|--------------|-------------------|
| Admin | ✅ | ✅ | ✅ |
| Finance | ✅ (finance.write) | ❌ | ❌ |
| HR | ❌ | ✅ (hr.write) | ❌ |
| Projektleiter | ❌ | ❌ | ✅ (projects.manage) |
| Office | ✅ (finance.write) | ❌ | ❌ |

### Freigeben

| Rolle | Berechtigung | Scope |
|-------|-------------|-------|
| Admin | ✅ Alle | Modulübergreifend |
| Finance Manager | finance.manage | Nur Finance-Dokumente |
| HR Manager | hr.manage | Nur HR-Dokumente |
| Projektleiter | projects.manage | Nur eigene Projektdokumente |

### Support

| Rolle | Darf | Darf nicht |
|-------|------|-----------|
| Support | Diagnose, Health-Indicator, Timeline lesen | Status ändern, Batch-Ops |
| Admin | Diagnose + Batch-Ops | Schema-Migration |
| Engineering | Alles | – |

## Eskalationsmatrix

| Problem | Erste Instanz | Eskalation | Engineering |
|---------|--------------|-----------|------------|
| Mail-Fehler (transient) | Auto-Retry | – | – |
| Mail-Fehler (permanent) | Support → prüfen | Admin → Config | Engineering → Provider |
| Snapshot-Fehler | Support → dokumentieren | Admin → Batch-Repair | Engineering → DB |
| Permission-Fehler | Support → Rollenzuweisung | Admin → Rollenänderung | Engineering → RPC |
| Compliance-Frage | Fachbereich | Compliance-Officer | Engineering → Retention |
| Signatur-Bedarf | Fachbereich → manuell | – | Engineering → E-Signatur |

## Weiterentwicklungsregeln

### Neuen Dokumenttyp hinzufügen

Basierend auf D54 Extension Standard:

1. `DocumentChainType` in `document-lifecycle.ts` erweitern
2. Consumer in `effective-context.ts` registrieren
3. Chain-Mapping in `document-chain.ts` definieren
4. Compliance-Klassifikation in `document-action-permissions.ts`
5. Signatur-Config in `document-signature.ts`
6. Shared Components: `DocumentMetaSummary`, `DocumentStatusConsequences` erweitern
7. DB-Migration mit 14-stelligem Timestamp
8. UI: List, Detail, Create mit Permission-Guards
9. Navigation und Registry-Integration
10. i18n in 8 Sprachen
11. Tests und Dokumentation

### Neues Modul an Plattform anschließen

1. Modulspezifische Permission-Scopes definieren
2. Consumer für Render-Pipeline registrieren
3. Attachment-Kontext in `document-attachment.ts` erweitern
4. Registry-Aggregation erweitern
5. KPI-Integration (falls relevant)
6. Dokumentation und Onboarding

## Beziehung zu bestehenden Runbooks

| Runbook | Zweck | Pfad |
|---------|-------|------|
| Team Operations Handbook | Rollenverteilung, Smoke, Batch | `docs/ops/TEAM_OPERATIONS_HANDBOOK.md` |
| Support Runbook | Fehlerdiagnose | `docs/ops/FINANCE_DOCUMENT_SUPPORT_RUNBOOK.md` |
| Failure Mode Guide | Provider-Fehler | `docs/ops/FINANCE_DOCUMENT_FAILURE_MODE_GUIDE.md` |
| Mail Hardening | Retry/Backoff | `docs/ops/MAIL_OPERATIONS_HARDENING_P9.md` |
| Operating Model | Ownership/Eskalation | **Dieses Dokument** |
