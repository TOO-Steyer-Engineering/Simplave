# PCFS1 — Projects Cost Forecast Stabilization

**Status:** Implemented  
**JSON:** `PCFS1_projects_cost_forecast_stabilization.json`

---

## 1. Stabilization issues addressed (audit)

| Issue | Mitigation |
|--------|------------|
| Long page read order did not match data dependencies (scenario/planned basis appeared after deep layers). | **Planned cost basis + scenario control** moved directly under the foundation summary. |
| Summary was a single sentence; users could not see the layer stack at a glance. | **PCFS1 badge**, **numbered sequence** (7 steps), and **fallback reminder** added (i18n). |
| `monetaryFoundationCrossRef` referred to «Planned cost basis» as “below” while that block could be read after monetary detail. | Cross-reference text updated to **“above”** in all 8 locales after reordering. |
| Two separate sections (“Excluded” + “Deferred follow-up”) fragmented the boundary story. | **Single “Boundaries & deferred scope”** section with two subtitles. |
| Footer links lacked context relative to in-section links. | **`linksIntro`** added. |

---

## 2. Sections / UI changes

| Area | Change |
|------|--------|
| `budget-forecast/page.tsx` | `SUMMARY_SEQUENCE_ITEM_KEYS` constant; expanded summary; planned-basis block repositioned; merged boundaries; links intro. |
| i18n (`projectCostForecast.*`) | New keys: `summaryPcfs1Badge`, `summarySequenceTitle`, `summarySequenceItem1`–`7`, `summaryFallbackReminder`, `sectionBoundariesTitle`, `sectionBoundariesExcludedSubtitle`, `sectionBoundariesDeferredSubtitle`, `linksIntro`; `monetaryFoundationCrossRef` wording fix (above vs below). |

---

## 3. What remains explicit (not upgraded)

- Canonical vs fallback semantics are unchanged in helpers; UI still labels partial coverage, blended rates, and unresolved cells in their respective sections.
- No new calculation layer, no schema changes, no payroll/AP integration.

---

## 4. Intentionally deferred (per JSON)

- Deeper scenario engines, payroll-linked Projects analytics, full staffing simulation — unchanged.

---

## 5. Related foundation docs

- `docs/projects/PCFF1_PROJECTS_COST_FORECAST_FOUNDATION.md` and referenced PC* foundation files.
