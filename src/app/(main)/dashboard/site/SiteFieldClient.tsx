"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  Ellipsis,
  FileChartColumn,
  Files,
  FolderOpen,
  ListChecks,
  NotebookPen,
  Plus,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { ProjectSiteLogPanel } from "@/components/projects/site-log/ProjectSiteLogPanel";
import { SiteHandoversPanel } from "@/app/(main)/dashboard/projects/[projectId]/site-docs/SiteDocsPanels";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePhoneWorkView } from "@/hooks/use-phone-work-view";
import { useT } from "@/i18n/useT";
import { writePhoneWorkView } from "@/lib/nav/phone-work-view";
import { Routes } from "@/lib/routes";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import { siteFieldHref, siteFieldNavSection, type SiteFieldSection } from "@/lib/site-field/site-field-url";
import { cn } from "@/lib/utils";

import { SiteQuickCapture } from "./SiteQuickCapture";

export type SiteFieldProject = {
  id: string;
  code: string;
  name: string;
};

/** Untere Leiste: genau fünf Elemente (vier Bereiche und in der Mitte das Plus). */
const PRIMARY: { section: SiteFieldSection; icon: LucideIcon; label: string }[] = [
  { section: "today", icon: Sun, label: "siteField.today" },
  { section: "diary", icon: NotebookPen, label: "siteField.diary" },
  { section: "tasks", icon: ListChecks, label: "siteField.tasks" },
  { section: "files", icon: Files, label: "siteField.files" },
];

/** Im Mehr-Menü der Kopfzeile. */
const SECONDARY: { section: SiteFieldSection; icon: LucideIcon; label: string }[] = [
  { section: "reports", icon: FileChartColumn, label: "siteField.reports" },
  { section: "handovers", icon: ArrowLeftRight, label: "siteField.handovers" },
  { section: "wiki", icon: BookOpen, label: "siteField.wiki" },
];

function projectLabel(project: SiteFieldProject): string {
  return project.code ? `${project.code} · ${project.name}` : project.name;
}

export function SiteFieldClient({
  projects,
  projectId,
  section,
  canSiteLogRead,
  canSiteLogWrite,
  canOpenProject,
  todaySlot,
  tasksSlot,
  filesSlot,
  plansSlot,
  reportsSlot,
  wikiSlot,
}: {
  projects: SiteFieldProject[];
  projectId: string | null;
  section: SiteFieldSection;
  canSiteLogRead: boolean;
  canSiteLogWrite: boolean;
  /** Normale Projektseite nur mit Projektrechten, nicht für reine Projektmitglieder. */
  canOpenProject: boolean;
  todaySlot: ReactNode;
  tasksSlot: ReactNode;
  filesSlot: ReactNode;
  plansSlot: ReactNode;
  reportsSlot: ReactNode;
  wikiSlot: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  useLockShellScroll(true, rootRef);
  const view = usePhoneWorkView();
  const [captureOpen, setCaptureOpen] = useState(false);
  const selected = projects.find((project) => project.id === projectId) ?? null;
  const canCapture = Boolean(selected) && canSiteLogWrite;

  function onCaptureChange(open: boolean) {
    setCaptureOpen(open);
    if (!open) router.refresh();
  }

  if (!selected) {
    return (
      <div ref={rootRef} data-site-field className="flex h-full min-h-0 w-full flex-1 flex-col overflow-y-auto px-4 py-4">
        <h1 className="mb-1 text-lg font-semibold">{t("siteField.pickProject")}</h1>
        <p className="mb-3 text-sm text-[var(--shell-text-secondary)]">{t("siteField.hint")}</p>
        {projects.length === 0 ? (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteField.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={siteFieldHref(project.id)}
                  className="flex min-h-12 items-center rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-3 text-base text-[var(--shell-text-primary)]"
                >
                  <span className="min-w-0 truncate">{projectLabel(project)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // Pläne brauchen Breite: die linke Leiste zeigt dann nur Symbole (bis xl).
  const slimNav = section === "plans";

  const navItem = (item: (typeof PRIMARY)[number], compact: boolean) => {
    const active = item.section === siteFieldNavSection(section);
    const Icon = item.icon;
    return (
      <Link
        key={item.section}
        // Unterlagen öffnen mit den Plänen; Dateien sind der zweite Reiter.
        href={siteFieldHref(selected.id, item.section === "files" ? "plans" : item.section)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-brand-primary)]",
          compact
            ? "flex min-w-14 flex-col items-center gap-0.5 px-1 py-1 text-[10.5px]"
            : cn("flex h-9 items-center gap-2 rounded-[5px] px-2.5 text-sm", slimNav && "justify-center px-0 xl:justify-start xl:px-2.5"),
          active
            ? compact
              ? "font-semibold text-[var(--theme-ink)]"
              : "bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]"
            : "text-[var(--shell-text-secondary)] hover:text-[var(--shell-text-primary)]",
        )}
      >
        <Icon className={compact ? "size-5" : "size-4"} strokeWidth={1.5} aria-hidden />
        <span className={cn(!compact && slimNav && "sr-only xl:not-sr-only")}>{t(item.label)}</span>
      </Link>
    );
  };

  const content = (
    <>
      {section === "today" ? todaySlot : null}
      {section === "diary" ? (
        canSiteLogRead ? (
          <ProjectSiteLogPanel
            active
            projectId={selected.id}
            canRead={canSiteLogRead}
            canWrite={canSiteLogWrite}
            canManagePlan={false}
            hidePlanTabs
          />
        ) : (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteField.diaryUnavailable")}</p>
        )
      ) : null}
      {section === "tasks" ? tasksSlot : null}
      {section === "files" || section === "plans" ? (
        <div className={cn("flex shrink-0 gap-1", section === "plans" ? "px-3 pt-3 pb-2" : "pb-3")} role="tablist">
          {(
            [
              ["plans", "siteField.plans"],
              ["files", "siteField.documents"],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={siteFieldHref(selected.id, key)}
              role="tab"
              aria-selected={section === key}
              data-site-files-tab={key}
              className={cn(
                "flex h-9 items-center rounded-[5px] px-3 text-sm no-underline",
                section === key
                  ? "bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]"
                  : "text-[var(--shell-text-secondary)] hover:text-[var(--shell-text-primary)]",
              )}
            >
              {t(label)}
            </Link>
          ))}
        </div>
      ) : null}
      {section === "files" ? filesSlot : null}
      {section === "plans" ? (
        canSiteLogRead ? (
          <div className="flex min-h-0 flex-1 flex-col">{plansSlot}</div>
        ) : (
          <p className="px-3 text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.unavailable")}</p>
        )
      ) : null}
      {section === "handovers" ? (
        canSiteLogRead ? (
          <SiteHandoversPanel projectId={selected.id} />
        ) : (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.unavailable")}</p>
        )
      ) : null}
      {section === "reports" ? (
        canSiteLogRead ? (
          reportsSlot
        ) : (
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteDocs.unavailable")}</p>
        )
      ) : null}
      {section === "wiki" ? wikiSlot : null}
    </>
  );

  return (
    <div ref={rootRef} data-site-field className="flex h-full min-h-0 w-full flex-1 overflow-hidden">
      {/* Desktop: Bereiche links, Erfassen darunter */}
      <nav
        aria-label={t("siteField.title")}
        className={cn(
          "hidden shrink-0 flex-col gap-1 border-r border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-3 md:flex",
          slimNav ? "w-16 px-2 xl:w-52 xl:px-3" : "w-52",
        )}
      >
        {PRIMARY.map((item) => navItem(item, false))}
        <div className="my-2 h-px bg-[var(--shell-border-subtle)]" aria-hidden />
        {SECONDARY.map((item) => navItem(item, false))}
        {canCapture ? (
          <button
            type="button"
            data-site-capture
            className="mt-3 flex h-9 items-center justify-center gap-2 rounded-[5px] bg-[var(--theme-button-primary-bg)] text-sm font-medium text-[var(--fg-on-accent)]"
            onClick={() => setCaptureOpen(true)}
          >
            <Plus className="size-4" strokeWidth={2} aria-hidden />
            <span className={cn(slimNav && "sr-only xl:not-sr-only")}>{t("siteField.capture")}</span>
          </button>
        ) : null}
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header
          data-site-field-header
          className="flex shrink-0 items-center gap-2 border-b border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] px-3 py-2"
        >
          <Link
            href={Routes.site}
            className="flex min-h-10 min-w-0 flex-1 items-center gap-1 text-[var(--shell-text-primary)] no-underline"
            aria-label={t("siteField.changeProject")}
          >
            <h1 className="min-w-0 truncate font-[family-name:var(--font-heading)] text-lg font-semibold">
              {projectLabel(selected)}
            </h1>
            <ChevronDown className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={t("siteField.more")}
                  data-site-more
                  className="flex size-10 items-center justify-center rounded-[5px] text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]"
                />
              }
            >
              <Ellipsis className="size-5" strokeWidth={1.5} aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-60">
              {SECONDARY.map((item) => {
                const Icon = item.icon;
                return (
                  <DropdownMenuItem key={item.section} render={<Link href={siteFieldHref(selected.id, item.section)} />}>
                    <Icon className="size-4" strokeWidth={1.5} aria-hidden />
                    {t(item.label)}
                  </DropdownMenuItem>
                );
              })}
              {canOpenProject ? (
                <DropdownMenuItem render={<Link href={Routes.projects.project(selected.id)} />}>
                  <FolderOpen className="size-4" strokeWidth={1.5} aria-hidden />
                  {t("siteField.toProject")}
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup
                value={view}
                onValueChange={(next: string) => {
                  writePhoneWorkView(next === "site" ? "site" : "full");
                  if (next === "full") router.push(Routes.dashboard);
                }}
              >
                <DropdownMenuRadioItem value="full">{t("siteField.viewFull")}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="site">{t("siteField.viewSite")}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main
          data-site-field-scroll
          className={cn(
            "min-h-0 flex-1 overscroll-y-contain",
            // Plan: volle Fläche, Zoom und Verschieben übernimmt die Planfläche selbst.
            section === "plans" ? "flex flex-col overflow-hidden" : "overflow-y-auto px-3 py-3",
          )}
        >
          <div className={cn("flex min-w-0 flex-col", section === "plans" ? "min-h-0 flex-1" : "min-h-0")}>{content}</div>
        </main>

        {/* Handy: genau fünf Elemente unten, das Plus in der Mitte */}
        <nav
          aria-label={t("siteField.title")}
          data-site-field-tabbar
          className="flex shrink-0 items-end justify-around border-t border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] px-1 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom,0px))] md:hidden"
        >
          {navItem(PRIMARY[0], true)}
          {navItem(PRIMARY[1], true)}
          <button
            type="button"
            data-site-capture
            aria-label={t("siteField.capture")}
            disabled={!canCapture}
            className="-mt-5 flex size-14 items-center justify-center rounded-full bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)] shadow-[0_6px_16px_color-mix(in_srgb,var(--theme-brand-primary)_35%,transparent)] disabled:opacity-40"
            onClick={() => setCaptureOpen(true)}
          >
            <Plus className="size-7" strokeWidth={2} aria-hidden />
          </button>
          {navItem(PRIMARY[2], true)}
          {navItem(PRIMARY[3], true)}
        </nav>
      </div>

      {canCapture ? (
        <SiteQuickCapture projectId={selected.id} open={captureOpen} onOpenChange={onCaptureChange} />
      ) : null}
    </div>
  );
}
