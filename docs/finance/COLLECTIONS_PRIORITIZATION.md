# Collections-Priorisierungslogik

**Version:** 2026-03-28  
**Quelle:** `receivables_reporting_collections_operations_cursor.json` (Phase 3)

---

## 1. Übersicht

Die Priorisierung ist transparent und abgeleitet aus:

- **Tage überfällig** (days_overdue)
- **Offener Betrag** (open_amount_cents)

Keine Black-Box-Scoring-Logik. Die Sortierung erfolgt zentral im Open-Items-Service.

---

## 2. Sortierlogik

```
1. Primär: Tage überfällig absteigend (älteste zuerst)
2. Sekundär: Offener Betrag absteigend (höchster zuerst)
```

Implementierung: `listOpenItems` sortiert vor dem Slice:

```ts
rows.sort((a, b) => {
  if (a.days_overdue !== b.days_overdue) return b.days_overdue - a.days_overdue;
  return b.open_amount_cents - a.open_amount_cents;
});
```

---

## 3. Erweiterbarkeit

- Spätere Prioritätsstufen (hoch/mittel/niedrig) können aus days_overdue und open_amount_cents abgeleitet werden
- Beispiel: hoch = 90+ Tage ODER Betrag > X; mittel = 31–90 Tage; niedrig = 1–30 Tage
- Keine komplexe Collections-Scoring-Magie – nur nachvollziehbare Kriterien

---

## 4. UI-Bezug (Core Operations Hub)

Die Sortierung und die Prioritätsbänder (`receivables-priority.ts`) werden auf der Route **`/dashboard/finance/open-items`** genutzt (Arbeitsliste, Triage-Kacheln, Collections-Fokus). **Plus:** `finance-plus-receivables-analytics` segmentiert dieselbe kanonische Datenbasis zusätzlich — ersetzt aber nicht die Arbeitsliste.

---

## 5. Follow-up-/Workflow-Block (Phase-0-Alignment)

Zuschnitt, No-Gos und Vertrag — siehe `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md` und die Umsetzung Stufe 1 in `FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md`. Die hier beschriebene Priorisierung bleibt **die** nachvollziehbare Triage-Basis für diesen Kontext.
