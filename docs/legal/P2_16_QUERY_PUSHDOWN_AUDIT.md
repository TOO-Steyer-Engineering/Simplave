# P2.16 Query Pushdown Audit

## Identifizierte Hotspots

### 1. getResolutionsForTenant
- **Problem**: Fetched alle Resolutionen inkl. closed, Filter in Memory
- **Optimierung**: `excludeClosed: true` → DB-Filter `resolution_status != 'closed'`
- **Status**: Umgesetzt

### 2. loadGovernanceOperationsDashboard
- **Problem**: Parallele Aufrufe von fetchGovernanceReportingAndCapacity, fetchOwnershipWorkloadMetrics, resolveLegalWorkQueuePaged, fetchWorkloadBalancingAndSuggestions – jede holt Resolutionen separat
- **Hinweis**: Vollständige Deduplizierung würde Refactoring erfordern; excludeClosed reduziert Datenmenge pro Query

### 3. resolveLegalWorkQueuePaged
- **Ablauf**: getResolutionsForTenant(5000) → fetchReviewMap, fetchAssignmentMap, getSlaForResolutions → In-Memory Filter/Sort/Page
- **Optimierung**: excludeClosed reduziert Rows; Filter/Sort/Page bleiben in Memory (Semantik-Erhalt)

### 4. fetchWorkloadBalancingAndSuggestions
- **Ablauf**: resolveLegalWorkQueue(2000) + fetchOwnershipWorkloadMetrics(5000) + listLegalQueueAssignableUsers
- **Hinweis**: Doppelte Resolution-Fetches; excludeClosed in beiden reduziert Last

## Priorisierte Kandidaten
1. ✅ excludeClosed in getResolutionsForTenant (umgesetzt)
2. Weitere DB-Filter (case_type, resolution_status) bei spezifischen Use-Cases möglich
3. Caching/Lazy-Load für Dashboard-Komponenten (UI-seitig)
