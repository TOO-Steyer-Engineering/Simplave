# Sidebar-Archiv (Legacy)

Stand: 2026-06-25

Die Sidebar wurde auf das shadcn/ui-Muster (`SidebarProvider`, `AppSidebar`, `SidebarTrigger`) umgestellt.

## Enthaltene Dateien

- `SidebarNav.legacy.tsx` — vollständige SidebarNav vor der shadcn-Migration (inkl. Accordion-Logik)

## Zurück zur alten Sidebar

1. `SidebarNav.legacy.tsx` nach `src/app/(main)/SidebarNav.tsx` kopieren
2. In `layout.tsx` wieder das `<aside>`-Markup verwenden (siehe unten) statt `<MainShell>`
3. `MainShell.tsx`, `src/components/app-sidebar.tsx` optional entfernen

### Altes Layout-Snippet (`layout.tsx`)

```tsx
import { SidebarNav } from "@/app/(main)/SidebarNav";

// … innerhalb CompanyThemeProvider, nach TopBar:
<div className="flex min-h-0 min-w-0 flex-1">
  <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-r border-[var(--shell-border-subtle)] bg-[var(--shell-sidebar-bg)]">
    <SidebarNav sections={[/* sections array */]} />
  </aside>
  <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-[var(--shell-main-bg)]">
    <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:px-10">
      <div className="w-full">{children}</div>
    </div>
  </main>
</div>
```

## Beibehaltene Funktionen in der neuen Version

- Accordion: genau eine Hauptkategorie offen; Wechsel schließt die vorherige
- Route-aware: aktive Sektion öffnet sich beim Navigieren automatisch
- localStorage-Persistenz (`easyerp.sidebar.openSectionId`)
- SBF-05: Ein-Item-Sektionen als Direktlink
- VT-03 pathPrefix / exact-Matching (Tests in `__tests__/SidebarNav.test.ts`)
