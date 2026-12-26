# Cross-Module Document Platform Rollout (P11)

**Version:** 2026-03-10

## Modulübergreifende Inventur

### Finance (voll integriert)
- Invoices, Offers, Orders, Credit Notes: Volle Document Pipeline
- Template-basiertes PDF-Rendering, Mail-Versand, Timeline, Permissions, Batch, Support

### HR (Kandidat für Migration)

| Bestehende Funktion | Aktuelle Implementierung | Plattform-Potenzial |
|---------------------|-------------------------|---------------------|
| Mitarbeiter-PDF | HTML-Print (Browser-Print → PDF) | Template-Pipeline möglich |
| Mitarbeiter-Dokumente | Upload/Download (PDF/DOC) | Kein Rendering nötig |
| Kandidaten-Dokumente | Upload (Recruiting) | Kein Rendering nötig |
| Qualifikations-Dokumente | Download-Route | Kein Rendering nötig |

**Empfehlung**: HR-Dokument-Upload bleibt eigenständig (kein Rendering-Bedarf). Für künftige HR-Dokumente (Verträge, Arbeitszeugnisse, Lohnabrechnungen) kann die Template-Pipeline angebunden werden.

### Projects (kein aktueller Bedarf)

| Bestehende Funktion | Status |
|---------------------|--------|
| CSV-Export | Eigenständig, kein Plattform-Bedarf |
| Docs-Register | Platzhalter ("Coming Soon") |
| Reports | HTML-Seiten, kein PDF |

**Empfehlung**: Bei künftiger Implementierung des Docs-Registers die Document-Pipeline nutzen.

### Settings/Templates (bereits integriert)

| Funktion | Status |
|---------|--------|
| Template-Preview (PDF) | ✅ Nutzt `interpolateTokens` + `pdf-lib` |
| Variablen-Registry | ✅ Nutzt `document-template-integration` |

## Rollout-Strategie

### Sofort anschließbar
- Keine Module erfordern sofortige Migration.

### Bei nächstem Bedarf
| Modul | Trigger | Aktion |
|-------|---------|--------|
| HR | Verträge/Zeugnisse mit Templates | Consumer registrieren, Template-Typ ergänzen |
| Projects | Docs-Register-Implementierung | Consumer registrieren, Render-Pipeline nutzen |

### Migrations-Muster für neue Module

```
1. DocumentChainType erweitern (document-lifecycle.ts)
2. Consumer registrieren (effective-context.ts)
3. Chain-Mapping definieren (document-chain.ts)
4. Template-Typ in document-template-integration.ts
5. Permission-Scope prüfen (z.B. hr.read, projects.read)
6. UI-Integration via Shared Components
```

## Anti-Patterns

- Kein künstlicher Rollout-Zwang auf Module ohne Bedarf
- Keine Kopie der Finance-Pipeline in andere Module
- Module registrieren sich über die zentrale Plattform, nicht parallel

## Keine Migration erforderlich

P11 ist eine Strategiephase ohne Code-Änderungen.
