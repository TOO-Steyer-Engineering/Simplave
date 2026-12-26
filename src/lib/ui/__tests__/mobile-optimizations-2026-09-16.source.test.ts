import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function read(rel: string) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

describe("Mobile-Optimierungen 2026-09-16", () => {
  it("schaltet Kanban- und Pipeline-Sortable auf dem Phone aus", () => {
    const tasks = read("src/components/tasks/TasksKanbanColumn.tsx");
    const pipeline = read("src/app/(main)/dashboard/crm/pipeline/PipelineColumn.tsx");
    expect(tasks).toContain("useIsMobile");
    expect(tasks).toMatch(/isMobile[\s\S]{0,180}TaskCardWithContextMenu|!isMobile[\s\S]{0,80}canDrag/);
    expect(pipeline).toContain("useIsMobile");
    expect(pipeline).toMatch(/disabled:\s*isMobile|!isMobile[\s\S]{0,80}canWrite/);
  });

  it("überlagert das Phone-Dock, damit die Scrollbar über den Footer läuft", () => {
    const shell = read("src/app/(main)/MainShell.tsx");
    expect(shell).toContain("data-mobile-chrome-dock");
    expect(shell).toMatch(/absolute inset-x-0 bottom-0/);
    expect(shell).toContain("--mobile-chrome-dock-height");
  });

  it("verhindert seitliches Scrollen auf dem Phone", () => {
    const css = read("src/app/globals.css");
    const tables = read("src/lib/ui/list-table-patterns.ts");
    expect(css).toMatch(/overscroll-behavior-x:\s*none/);
    expect(tables).toMatch(/max-md:overflow-x-hidden/);
  });

  it("setzt Container-Radius auf 5px und entfernt den Avatar-Kreisrand", () => {
    const css = read("src/app/globals.css");
    const avatar = read("src/components/ui/avatar.tsx");
    expect(css).toContain("--radius: 5px");
    expect(css).toMatch(/\.ui-card[\s\S]{0,80}border-radius:\s*5px/);
    expect(avatar).not.toContain("after:border-border");
  });

  it("blendet Spaltenfilter auf dem Phone aus und legt Filter/Export auf die Zählzeile", () => {
    const header = read("src/components/ui/app-table-column-header.tsx");
    const columns = read("src/components/ui/list-table-column-visibility.tsx");
    const footer = read("src/components/list/list-table-filters-classes.ts");
    const browse = read("src/components/ui/list-browse-page-header.tsx");
    const tools = read("src/components/ui/list-browse-mobile-tools.tsx");
    const css = read("src/app/globals.css");
    expect(header).toContain("useIsMobile");
    expect(columns).toContain("useIsMobile");
    expect(footer).toContain("browse-count-footer");
    expect(browse).toContain("ListBrowseMobileToolsSlot");
    expect(browse).toContain("trailing={trailing}");
    expect(browse).toMatch(/isMobile \? null : trailing/);
    expect(tools).toContain("common.filterAndExport");
    expect(tools).toContain("data-browse-mobile-tools-menu");
    expect(tools).toContain("BrowseMobileToolsMenuProvider");
    expect(tools).toContain("after:content-[attr(aria-label)]");
    expect(tools).toContain("flex-col");
    expect(css).toContain("[data-browse-mobile-tools-menu]");
    const popover = read("src/components/ui/popover.tsx");
    expect(popover).toContain("data-browse-mobile-inline-scope");
    const inlineTitle = popover.slice(
      popover.indexOf('data-slot="popover-title"'),
      popover.indexOf("PopoverPrimitive.Title"),
    );
    expect(inlineTitle).not.toContain("{...props}");
    expect(read("src/components/ui/date-picker.tsx")).toContain("BrowseMobileToolsNestingPause");
  });

  it("öffnet Atlas/Chat-Tastatur auf dem Phone erst nach Tipp und klemmt an visualViewport", () => {
    const atlas = read("src/components/ai/AiChatWidget.tsx");
    const chat = read("src/components/chat/InternalChatPanel.tsx");
    const composer = read("src/components/chat/ChatSurface.tsx");
    const bounds = read("src/lib/ai/use-ai-chat-shell-bounds.ts");
    const search = read("src/components/search/GlobalSearchField.tsx");
    const shell = read("src/app/(main)/MainShell.tsx");
    const pill = read("src/lib/ui/chat-composer-pill.ts");
    expect(atlas).toMatch(/if \(open && !fillStage\)/);
    expect(composer).toContain("inputMode");
    expect(composer).toContain("readOnly");
    expect(bounds).toContain("visualViewport");
    expect(bounds).toContain('height: "100lvh"');
    expect(bounds).not.toContain('height: "100dvh"');
    expect(composer).toContain("usePhoneKeyboardBottomInset");
    expect(composer).toContain("translateY");
    expect(atlas).toContain("fillChatStageShellStyle");
    expect(chat).toContain("fillChatStageShellStyle");
    expect(atlas).toContain("MOBILE_OVERLAY_SAFE_AREA_CLASS");
    expect(chat).toContain("MOBILE_OVERLAY_SAFE_AREA_CLASS");
    expect(atlas).toContain("MOBILE_OVERLAY_CHROME_FLUSH_CLASS");
    expect(chat).toContain("MOBILE_OVERLAY_CHROME_FLUSH_CLASS");
    expect(pill).toContain("dark:bg-transparent");
    expect(search).toContain("keepKeyboardClosed");
    expect(search).toContain('inputMode={keepKeyboardClosed ? "none"');
    expect(search).toContain("CHAT_COMPOSER_PILL_CLASS");
    expect(search).toContain("!bg-[var(--shell-main-bg)]");
    expect(shell).toContain("usePhoneVirtualKeyboardOpen");
    expect(shell).toContain("data-phone-keyboard-open");
  });

  it("macht Chat-Bubbles 5px rund und Reaktionen ohne Fläche", () => {
    const bubble = read("src/components/ui/bubble.tsx");
    const chat = read("src/components/chat/InternalChatPanel.tsx");
    expect(bubble).toContain("rounded-[5px]");
    expect(bubble).not.toContain("ring-3 ring-card");
    expect(chat).not.toMatch(/reaction\.mine && "bg-muted"/);
  });

  it("färbt Hub-Kacheln im Darkmode explizit und macht Meilenstein-Button sichtbar", () => {
    const hub = read("src/components/shell/MobileNavHub.tsx");
    const gantt = read("src/components/projects/ProjectDetailGanttClient.tsx");
    expect(hub).toContain("text-[var(--shell-text-primary)]");
    expect(hub).toContain("bg-[var(--shell-muted-bg)]");
    expect(hub).toContain("rounded-[5px]");
    expect(gantt).toContain("data-new-milestone-button");
  });

  it("gibt Buttons, Hub-Kacheln und Container denselben 5px-Radius", () => {
    const button = read("src/components/ui/button.tsx") + read("src/components/ui/button-classes.ts");
    const css = read("src/app/globals.css");
    const create = read("src/components/shell/ShellCreateMenu.tsx");
    expect(button).toContain("rounded-[5px]");
    expect(css).toContain("--radius: 5px");
    expect(css).toContain("--radius-lg: 5px");
    expect(create).toContain("rounded-[5px] bg-[var(--theme-brand-primary)]");
  });

  it("legt Projektstunden excelartig an und verlinkt Ich/Export zum Unterschreiben", () => {
    const panel = read("src/components/projects/ProjectTimeEntriesPanel.tsx");
    expect(panel).toContain("employeeMe");
    expect(panel).toContain("grandTotal");
    expect(panel).toContain("colKw");
    expect(panel).toContain("exportSign");
    expect(panel).toContain("data-week-contrast");
    const filterRow = panel.slice(panel.indexOf("data-time-entries-filter-row"));
    expect(filterRow).toContain('className="h-7 rounded-[5px] px-2 text-xs"');
    expect(filterRow).toContain('className: "h-7 rounded-[5px] px-2 text-xs"');
    expect(filterRow).not.toContain("h-7 rounded-[2px]");
  });

  it("öffnet Dashboard-Punkte mit Filter und hebt Notes/Hero nach", () => {
    const actions = read("src/lib/dashboard/dashboard-action-items.ts");
    const quals = read("src/app/(main)/dashboard/hr/hr-plus-qualifications/page.tsx");
    const notes = read("src/components/notes/NoteEditor.tsx");
    const css = read("src/app/globals.css");
    expect(actions).toContain("status=EXPIRING");
    expect(actions).toContain("overdue=yes");
    expect(actions).toContain("buildFinanceInvoicesPendingApprovalTenantHref");
    const invoicesPage = read("src/app/(main)/dashboard/finance/invoices/page.tsx");
    expect(invoicesPage).toContain("approvalPendingRequested");
    expect(invoicesPage).toContain("requireFinanceRead");
    expect(quals).toMatch(/statusFilter/);
    expect(notes).toContain("flex-wrap");
    expect(notes).toContain("data-note-attachments");
    expect(css).toMatch(/\[data-mobile-status-scrim\][\s\S]{0,400}backdrop-filter:\s*none/);
  });
});
