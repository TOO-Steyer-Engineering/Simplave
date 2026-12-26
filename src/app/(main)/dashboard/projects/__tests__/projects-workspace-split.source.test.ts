/** @vitest-environment node */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const projectsDir = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(relativeFromProjects: string) {
  return readFileSync(join(projectsDir, relativeFromProjects), "utf8");
}

describe("Projects workspace list+detail split wiring", () => {
  it("hub page wraps dashboard in ProjectsWorkspaceSplit", () => {
    const page = read("page.tsx");
    expect(page).toContain("ProjectsWorkspaceSplit");
    expect(page).toContain("ProjectsHubClient");
    expect(page).toContain("PROJECTS_WORKSPACE_DASHBOARD_ID");
  });

  it("project layout wraps existing chrome in ProjectsWorkspaceSplit", () => {
    const layout = read("[projectId]/layout.tsx");
    expect(layout).toContain("ProjectsWorkspaceSplit");
    expect(layout).toContain("ProjectDetailHeader");
    expect(layout).toContain("ProjectDetailChrome");
    expect(layout).toContain("selectedId={projectId}");
  });

  it("list page redirects into the hub split", () => {
    const page = read("list/page.tsx");
    expect(page).toContain("redirect(");
    expect(page).toContain("Routes.projects.root");
    expect(page).not.toContain("ProjectsListClient");
  });

  it("browse list is an Item list with dashboard row and attached favorites", () => {
    const list = read("ProjectsBrowseList.tsx");
    expect(list).toContain("ItemGroup");
    expect(list).toContain("ScrollArea");
    expect(list).toContain("PROJECTS_WORKSPACE_DASHBOARD_ID");
    expect(list).toContain("groupProjectsWorkspaceList");
    expect(list).not.toContain("AppTable");
  });

  it("puts project code left and status right below the title", () => {
    const list = read("ProjectsBrowseList.tsx");
    const titleStart = list.indexOf("<ItemTitle className=\"max-w-full\">");
    const titleEnd = list.indexOf("</ItemTitle>", titleStart);
    const titleBlock = list.slice(titleStart, titleEnd);
    expect(titleBlock).toContain("{project.name}");
    expect(titleBlock).not.toContain("Badge");
    expect(list).toContain(
      'className="flex w-full min-w-0 items-center justify-between gap-2"',
    );
    const metaRowStart = list.indexOf(
      'className="flex w-full min-w-0 items-center justify-between gap-2"',
    );
    const metaRowEnd = list.indexOf("</div>", metaRowStart);
    const metaRow = list.slice(metaRowStart, metaRowEnd);
    const codePos = metaRow.indexOf("{code}");
    const statusPos = metaRow.indexOf("{statusLabel}");
    expect(codePos).toBeGreaterThan(-1);
    expect(statusPos).toBeGreaterThan(codePos);
  });

  it("split shell uses resizable panels like Beteiligte", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toContain("ResizablePanelGroup");
    expect(split).toContain("ProjectsBrowseList");
    expect(split).toContain("HUB_SHELL_CLASS");
    expect(split).not.toContain("ProjectsBrowseTable");
  });

  it("supports collapsed list rail with persisted prefs", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toContain("initialListCollapsed");
    expect(split).toContain("listCollapsed");
    expect(split).toContain("setProjectsWorkspaceListCollapsed");
    expect(split).toContain("PROJECT_LIST_RAIL");
    expect(split).toContain('"rail"');

    const list = read("ProjectsBrowseList.tsx");
    expect(list).toContain('"full" | "rail"');
    expect(list).toContain("overviewTooltip");
    expect(list).toContain("Tooltip");
  });

  it("project switch keeps the current L3 tab query", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toContain("useSearchParams");
    expect(split).toContain("projectCanonicalHref");
    expect(split).toContain("resolveContextTab");
    expect(split).toMatch(/searchParams\.get\("tab"\)/);
    expect(split).not.toMatch(/selectProject[\s\S]*Routes\.projects\.project\(projectId\)\s*\)/);
  });

  it("renders phone detail actions in the h-9 header beside back", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toContain("ProjectsWorkspaceDetailHeaderSlotProvider");
    expect(split).toContain("ProjectsWorkspaceDetailHeaderActions");
    expect(split).toMatch(/<BackButton[\s\S]*<ProjectsWorkspaceDetailHeaderActions/);
    expect(split).toMatch(
      /<header className="flex h-9 min-h-9 min-w-0 shrink-0 items-center gap-3 px-3">/,
    );
    expect(split).not.toMatch(
      /<header className="flex h-9 min-h-9 shrink-0 items-center gap-3 border-b/,
    );
  });

  it("shows the selected project name in the phone header and truncates overflow", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toContain("projectsWorkspaceMobileDetailTitle");
    expect(split).toContain('t("nav.arni.uebersicht")');
    expect(split).toContain('className="min-w-0 flex-1 truncate text-sm font-semibold"');
    expect(split).toContain("title={mobileDetailTitle}");
    expect(split).toMatch(
      /<h1[\s\S]*title=\{mobileDetailTitle\}[\s\S]*\{mobileDetailTitle\}[\s\S]*<\/h1>/,
    );
    expect(split).toMatch(/<BackButton[\s\S]*\{mobileDetailTitle\}[\s\S]*ProjectsWorkspaceDetailHeaderActions/);
  });

  it("rail uses unfiltered projects grouped favorites then rest", () => {
    const split = read("ProjectsWorkspaceSplit.tsx");
    expect(split).toMatch(/railProjects[\s\S]*groupProjectsWorkspaceList\(projects, favoriteIds\)/);
    expect(split).toMatch(/listProjects = railCollapsed \? railProjects : filtered/);
    expect(split).toMatch(/projects=\{listProjects\}/);
  });
});
