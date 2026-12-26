import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const projectIdDir = join(process.cwd(), "src/app/(main)/dashboard/projects/[projectId]");

describe("project detail page source", () => {
  it("enthält keine Hub-Link-Leiste zu /work oder /plus", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    expect(src).not.toMatch(/projectHubNavLinkClass/);
    expect(src).not.toMatch(/\/plus/);
    expect(src).toMatch(/searchParams/);
  });

  it("prüft requireProjectsRead vor dem Panel-Switch (ungeschützte Tabs)", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const pageFn = src.indexOf("export default async function ProjectDetailPage");
    const guard = src.indexOf("await requireProjectsRead", pageFn);
    const render = src.indexOf("return renderPanel", pageFn);
    expect(pageFn).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(pageFn);
    expect(render).toBeGreaterThan(guard);
  });

  it("Overview-Panel ohne ShellPageTitle (Hub-Chrome statt Seitentitel)", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const overviewStart = src.indexOf("async function OverviewPanel");
    const overviewEnd = src.indexOf("async function AufgabenPanel");
    expect(overviewStart).toBeGreaterThan(-1);
    expect(overviewEnd).toBeGreaterThan(overviewStart);
    const overview = src.slice(overviewStart, overviewEnd);
    expect(overview).not.toMatch(/ShellPageTitle/);
    expect(overview).toMatch(/ProjectFormDialog/);
    expect(overview).toMatch(/ProjectWorkLinesPanel/);
    expect(overview).toMatch(/layout=["']page["']/);
  });

  it("Overview-Panel übergibt kein onOpenChange an ProjectFormDialog (Server→Client)", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const overviewStart = src.indexOf("async function OverviewPanel");
    const overviewEnd = src.indexOf("async function AufgabenPanel");
    const overview = src.slice(overviewStart, overviewEnd);
    expect(overview).not.toMatch(/onOpenChange/);
  });

  it("Organigram-Panel zeigt das Chart inline, nicht den Öffnen-Button", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function OrganigramPanel");
    const end = src.indexOf("async function AdminPanel");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const panel = src.slice(start, end);
    expect(panel).toMatch(/OrgChartClient/);
    expect(panel).toMatch(/embedded/);
    expect(panel).toMatch(/initialProjectId=\{projectId\}/);
    expect(panel).not.toMatch(/ProjectOrgChartOpenButton/);
    expect(panel).not.toMatch(/organigramPanelHint/);
    expect(panel).toMatch(/flex min-h-0 min-w-0 flex-1 flex-col/);
    expect(panel).not.toMatch(/min\(70vh,\s*760px\)/);
  });

  it("Kalender-Panel zeigt den Planungskalender inline, nicht den Öffnen-Link", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function KalenderPanel");
    const end = src.indexOf("async function WikiPanel");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const panel = src.slice(start, end);
    expect(panel).toMatch(/loadPlanningCalendarData/);
    expect(panel).toMatch(/PlanningSchedulerNoSSR/);
    expect(panel).toMatch(/workLines=\{data\.workLines\}/);
    expect(panel).toMatch(/embedded/);
    expect(panel).not.toMatch(/projects\.plan\.open_calendar/);
    expect(panel).not.toMatch(/planningUrl/);
    expect(panel).toMatch(/flex min-h-0 min-w-0 flex-1 flex-col/);
    expect(panel).not.toMatch(/min\(70vh,\s*760px\)/);
  });

  it("Admin-Panel ist ein KPI-Dashboard ohne Strang-Essays", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function AdminPanel");
    const end = src.indexOf("async function renderPanel");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const panel = src.slice(start, end);
    expect(panel).toMatch(/ProjectAdminDashboard/);
    expect(panel).not.toMatch(/ShellPageTitle/);
    expect(panel).not.toMatch(/ProjectCommercialsStrandSection/);
    expect(panel).not.toMatch(/ProjectHoursForecastCommercialsCard/);
    expect(panel).not.toMatch(/ProjectPlanBudgetFoundationCard/);
    expect(panel).not.toMatch(/ProjectBudgetVsActualCard/);
    expect(panel).not.toMatch(/ProjectFinanceReviewLinksCard/);
    expect(panel).not.toMatch(/ProjectInvoiceBoundaryApprovalCard/);
    expect(panel).not.toMatch(/ProjectFinanceTrackingOverview/);
  });

  it("Wiki-Panel bindet NotesClient mit projectId, nicht wikiPanelHint", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function WikiPanel");
    const end = src.indexOf("async function DateienPanel");
    const panel = src.slice(start, end);
    expect(panel).toMatch(/NotesClient/);
    expect(panel).toMatch(/projectId/);
    expect(panel).toMatch(/linkScope/);
    expect(panel).toMatch(/embedded/);
    expect(panel).toMatch(/selectWikiNotesDataset/);
    expect(panel).not.toMatch(/wikiPanelHint/);
    expect(panel).not.toMatch(/common\.comingSoon/);
  });

  it("Dateien-Panel bindet FilesFolderExplorer, nicht comingSoon", () => {
    const src = readFileSync(join(projectIdDir, "page.tsx"), "utf8");
    const start = src.indexOf("async function DateienPanel");
    const end = src.indexOf("async function MitgliederPanel");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const panel = src.slice(start, end);
    expect(panel).toMatch(/FilesFolderExplorer/);
    expect(panel).toMatch(/loadProjectFilesExplorerContext/);
    expect(panel).toMatch(/projectId/);
    expect(panel).not.toMatch(/common\.comingSoon/);
    expect(panel).not.toMatch(/ShellPageTitle/);
    expect(panel).not.toMatch(/docs\/upload/);
    expect(panel).not.toMatch(/project_documents/);
  });
});

describe("project detail layout fill height", () => {
  it("legt die L3-Tabs über Notizen/View-Switcher, dann den Inhalt; Chrome füllt die Resthöhe mit Padding", () => {
    const layout = readFileSync(join(projectIdDir, "layout.tsx"), "utf8");
    const chrome = readFileSync(join(projectIdDir, "ProjectDetailChrome.tsx"), "utf8");
    const header = readFileSync(join(projectIdDir, "ProjectDetailHeader.tsx"), "utf8");
    expect(layout).toMatch(/ProjectDetailHeader/);
    expect(layout).toMatch(/ProjectDetailChrome/);
    expect(layout).toMatch(/header=\{/);
    expect(layout).not.toMatch(/className="flex flex-1 flex-col gap-4"/);
    expect(layout).not.toMatch(/className="space-y-4"/);
    expect(chrome).toMatch(/header\?:/);
    expect(chrome).toMatch(/useIsMobile/);
    expect(chrome).toMatch(/isMobile \? \(\s*header\s*\)/);
    const headerIdx = chrome.indexOf("{header ?");
    const notesIdx = chrome.indexOf("<ProjectDetailNotesRow");
    const contentIdx = chrome.indexOf("{children}");
    expect(headerIdx).toBeGreaterThan(-1);
    expect(notesIdx).toBeGreaterThan(headerIdx);
    expect(contentIdx).toBeGreaterThan(notesIdx);
    expect(chrome).toMatch(/!flushContent && "p-4"/);
    expect(chrome).toMatch(/flushContent = tab === "organigram"/);
    expect(chrome).toMatch(/hasToolbar \? "shrink-0 px-4 pt-3" : "h-0 overflow-visible"/);
    expect(chrome).toMatch(/hide && "hidden"/);
    expect(header).toMatch(/phoneDock/);
    expect(header).toMatch(/useProjectsWorkspaceDetailHeaderSlot/);
  });

  it("Chrome blendet EntityNotesPanel bei tab=wiki aus", () => {
    const chrome = readFileSync(join(projectIdDir, "ProjectDetailChrome.tsx"), "utf8");
    expect(chrome).toMatch(/tab === ["']wiki["']/);
  });
});

describe("project detail header chrome", () => {
  it("legt die L3-Tabs im Detail-Panel auf Desktop, im Phone-Dock auf Mobile", () => {
    const src = readFileSync(join(projectIdDir, "ProjectDetailHeader.tsx"), "utf8");
    expect(src).not.toMatch(/ui-section/);
    expect(src).not.toMatch(/<h1\b/);
    expect(src).not.toMatch(/PROJECT_HUB_PANEL_HEAD_CLASS/);
    expect(src).not.toMatch(/PageShellHeader/);
    expect(src).toMatch(/projects\.list\.addToFavorites/);
    expect(src).toMatch(/ShellTabChromeNavigation/);
    expect(src).toMatch(/placement=["']shell["']/);
    expect(src).toMatch(/useIsMobile/);
    expect(src).toMatch(/useProjectsWorkspaceDetailHeaderSlot/);
    expect(src).not.toMatch(/projects\.detail\.edit/);
    expect(src).not.toMatch(/archiveProjectForm/);
    expect(src).toMatch(/DropdownMenu/);
    expect(src).toMatch(/projects\.list\.archive/);
  });
});

describe("project detail notes + view chrome", () => {
  it("legt + Notizen ins Erstellen-Menü und den View-Switcher in die Ordnerzeile", () => {
    const layout = readFileSync(join(projectIdDir, "layout.tsx"), "utf8");
    const chrome = readFileSync(join(projectIdDir, "ProjectDetailChrome.tsx"), "utf8");
    expect(layout).toMatch(/ProjectDetailChrome/);
    expect(layout).not.toMatch(/<EntityNotesPanel/);
    expect(chrome).toMatch(/createViaShell/);
    expect(chrome).toMatch(/ProjectDetailFolderToolbarProvider/);
    expect(chrome).toMatch(/useProjectDetailFolderToolbarRender/);
  });
});
