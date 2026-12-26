"use client";

import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent, KeyboardSensor } from "@dnd-kit/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { appToast } from "@/lib/ui/app-toast";
import { PortfolioTimelineScopePopover } from "@/components/projects/PortfolioTimelineScopePopover";
import { ProjectTimelineBarVisual } from "@/components/projects/ProjectTimelineBar";
import { ProjectTimelineHoverContent } from "@/components/projects/ProjectTimelineHoverContent";
import { ProjectTimelineDragHandles } from "@/components/projects/ProjectTimelineDragHandles";
import { ProjectTimelineMilestoneMarkers } from "@/components/projects/ProjectTimelineMilestoneMarkers";
import { ProjectTimelineScaleHeader } from "@/components/projects/ProjectTimelineScaleHeader";
import {
  useSyncedHorizontalScroll,
  useVerticalScrollbarInset,
} from "@/components/ui/app-table";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useT } from "@/i18n/useT";
import type { PortfolioTimelineRow } from "./_lib/load-portfolio-timeline-data";
import { defaultTimelineMonths, portfolioTimelineUrl } from "./portfolio-timeline-url";
import { updateProjectPlanDates } from "./actions";
import {
  applyDragToPlanDates,
  isDragMode,
  pxDeltaToDays,
  type PortfolioTimelineWindow,
} from "@/lib/projects/portfolio-timeline-window";
import { resolveProjectTimeline } from "@/lib/projects/project-timeline";
import { OVERVIEW_PANEL_SURFACE_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import {
  LIST_TABLE_HEADER_BG_CLASS,
  LIST_TABLE_HEADER_SCROLL_CLASS,
  LIST_TABLE_HEADER_SCROLL_SLOT,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

const NAME_COL_CLASS = "w-56 shrink-0 border-r border-border/60 px-3";

// Fixierte Projektspalte beim waagerechten Scrollen — etabliertes Muster aus
// TimeTrackingClient.tsx (sticky left-0 + deckender Hintergrund + z-10, siehe
// dortige th/td um Zeile 699/723/761). Kopf- und Körperzellen brauchen je
// einen eigenen deckenden Hintergrund, sonst scheint die Zeitachse beim
// Scrollen darunter durch.
const NAME_COL_STICKY_CLASS = "sticky left-0 z-10";

/** Welcher Pfad die Änderung ausgelöst hat — bestimmt die Toast-ID der Zeile. */
type PersistVariant = "drag" | "undo";

export function PortfolioTimelineClient({
  rows,
  axis,
  truncated,
  canManage,
}: {
  rows: PortfolioTimelineRow[];
  axis: PortfolioTimelineWindow;
  truncated: boolean;
  canManage: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [items, setItems] = useState(rows);
  const [, startTransition] = useTransition();
  const trackRef = useRef<HTMLDivElement | null>(null);
  // Getrennte Scroll-Container für Kopfzeile und Körper (siehe Layout unten).
  const headerScrollRef = useRef<HTMLDivElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const sensors = useSensors(
    // 4 px Schwelle: ein Klick auf den Projektlink darf kein Ziehen auslösen.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  // Laufende Nummer je Zeile: schützt gegen überholende Server-Antworten
  // (Review Fix-Runde 1, IMPORTANT 2) — zwei schnelle Züge auf derselben
  // Zeile dürfen sich nicht durch eine spät eintreffende, ältere Antwort
  // gegenseitig überschreiben. Nur die Antwort mit der zum Aufrufzeitpunkt
  // aktuellsten Nummer darf noch etwas an `items` oder am Toast ändern.
  const dragSeqRef = useRef(new Map<string, number>());

  function nextDragSeq(id: string): number {
    const seq = (dragSeqRef.current.get(id) ?? 0) + 1;
    dragSeqRef.current.set(id, seq);
    return seq;
  }

  // Feste Toast-ID je Zeile (statt automatisch generierter ID pro Aufruf):
  // ein neuerer Zug ersetzt so den Toast eines älteren Zugs auf derselben
  // Zeile, statt ihn stehen zu lassen (Review Fix-Runde 1, IMPORTANT 3) —
  // sonst bliebe der "Rückgängig"-Knopf eines längst überholten Zugs
  // klickbar und würde einen neueren, bereits gespeicherten Zug stillschweigend
  // verwerfen.
  //
  // Zusätzlich unterscheidet die ID seit dem Abschluss-Review (I3) den Zug vom
  // Zurückschreiben: Ein Klick auf die Toast-Aktion verwirft den Toast, in dem
  // die Aktion sitzt. Trüge die Rückmeldung des Zurückschreibens dieselbe ID,
  // schluckt `sonner` sie (der Toast gilt als gerade entfernt) — bei einem
  // fehlgeschlagenen "Rückgängig" rollte der Balken zurück, ohne dass der
  // Nutzer irgendetwas erfuhr. Die beiden Pfade wechseln sich ab
  // ("drag" → "undo" → "drag" → …), es bleibt trotzdem höchstens ein Toast je
  // Zeile sichtbar (siehe `staleToastId` in `persist`).
  function toastIdFor(id: string, variant: PersistVariant): string {
    return `portfolio-timeline-plan-dates:${variant}:${id}`;
  }

  // Alle aktuell sichtbaren Toast-IDs dieser Seite (siehe toastIdFor) — nötig,
  // um sie bei einem echten Zeitraumwechsel gezielt zu verwerfen (Review
  // Fix-Runde 2, IMPORTANT N1, siehe periodKey-Effekt unten).
  const openToastIdsRef = useRef(new Set<string>());

  // Zeilen mit einem noch laufenden Zug (zwischen `persist()`-Aufruf und
  // Antwort der Server-Action) — siehe rows-Sync-Effekt unten (Review
  // Fix-Runde 2, nachrangiger Punkt: Flackern bei fremder Revalidierung).
  const pendingDragIdsRef = useRef(new Set<string>());

  const monthFrom = axis.months[0]?.key ?? "";
  const monthTo = axis.months[axis.months.length - 1]?.key ?? monthFrom;
  const defaultMonths = defaultTimelineMonths(new Date());
  const filtersActive = monthFrom !== defaultMonths.from || monthTo !== defaultMonths.to;
  // Signatur des sichtbaren Zeitraums — ändert sich nur, wenn der Nutzer den
  // Zeitraum im Popover wechselt, nicht bei jeder `rows`-Revalidierung.
  const periodKey = `${monthFrom}-${monthTo}`;

  // Kopf und Körper sind zwei getrennte waagerechte Scroll-Container — ohne
  // diese Kopplung liefen Monatsraster und Balken beim Scrollen auseinander.
  useSyncedHorizontalScroll(true, headerScrollRef, bodyScrollRef);
  const verticalScrollbarInset = useVerticalScrollbarInset(
    true,
    bodyScrollRef,
    `${items.length}-${periodKey}`,
  );

  // `rows` synchronisieren statt die Komponente per `key` neu zu mounten
  // (Review Fix-Runde 2, IMPORTANT N1/N2). Ein `key`-Remount hätte den
  // ursprünglichen CRITICAL-1-Fund aus Runde 1 zwar behoben, dabei aber zwei
  // neue Probleme erzeugt: Der `Toaster` liegt global in
  // app-ui-providers.tsx, also außerhalb des neu montierten Teilbaums, und
  // das `PortfolioTimelineScopePopover` verliert seinen eigenen Open-State
  // (unkontrollierter Base-UI-`Popover`) bei jedem Remount.
  //
  // `updateProjectPlanDates` ruft `revalidatePath(PORTFOLIO_TIMELINE_PATH)`
  // auf (`actions.ts`) — nach **jedem** erfolgreichen Zug kommt also eine
  // neue `rows`-Referenz herein, nicht nur bei einem Zeitraumwechsel. Dieser
  // Effekt übernimmt die frischen Zeilen deshalb bei jeder neuen `rows`-Prop,
  // lässt dabei aber Zeilen mit einem noch laufenden Zug unangetastet (sonst
  // würde die Revalidierung von Zeile B den optimistischen Zustand von
  // Zeile A kurz durch (noch nicht aktualisierte) Serverdaten ersetzen —
  // sichtbares Flackern, das sich sonst von allein heilt, hier aber ohne
  // Aufwand vermieden wird, weil wir den Sync ohnehin anfassen).
  useEffect(() => {
    setItems((current) =>
      rows.map((row) => {
        if (!pendingDragIdsRef.current.has(row.id)) return row;
        const existing = current.find((c) => c.id === row.id);
        return existing ?? row;
      }),
    );
  }, [rows]);

  // Offene Toasts dieser Seite verwerfen — aber ausdrücklich nur bei einem
  // echten Zeitraumwechsel (Abhängigkeit `periodKey`, nicht `rows`). Review
  // Fix-Runde 3, CRITICAL: Der ursprüngliche Effekt hing an `rows` und hat
  // damit den eigenen, gerade erst gesetzten Rückgängig-Toast bei jedem
  // erfolgreichen Zug sofort wieder verworfen (revalidatePath liefert eine
  // neue `rows`-Referenz auch ohne Zeitraumwechsel) — "Rückgängig" war
  // dadurch praktisch unbenutzbar. `periodKey` ändert sich ausschließlich,
  // wenn der Nutzer "Von"/"Bis" im Popover wechselt, nicht beim Speichern
  // eines Zugs.
  //
  // Aufräumfunktion (Review Fix-Runde 4, MAJOR): Ohne Cleanup bleibt ein
  // offener Rückgängig-Toast bestehen, wenn die Seite verlassen wird (Link-
  // Klick, clientseitige Navigation) oder eine Fehlergrenze den Teilbaum
  // abbaut — sein `onClick` schreibt dann weiterhin in die DB, ohne dass
  // sich am Bildschirm noch etwas zeigt (dieselbe Klasse Fehler wie N1, nur
  // durch Abbau statt Zeitraumwechsel ausgelöst). Die Cleanup-Funktion läuft
  // sowohl vor jedem erneuten Effekt-Lauf (harmlos, räumt ein bereits
  // geleertes Set auf) als auch beim endgültigen Abbau der Komponente —
  // genau dort greift sie tatsächlich.
  useEffect(() => {
    // Set-Instanz einmal einfangen: `openToastIdsRef.current` wird nie neu
    // zugewiesen (nur befüllt/geleert), daher bleibt die Referenz über die
    // gesamte Lebensdauer des Effekts hinweg gültig — die Cleanup-Funktion
    // sieht damit auch Toasts, die erst nach diesem Effekt-Lauf hinzukamen.
    const openToastIds = openToastIdsRef.current;
    openToastIds.forEach((id) => appToast.dismiss(id));
    openToastIds.clear();
    return () => {
      openToastIds.forEach((id) => appToast.dismiss(id));
      openToastIds.clear();
    };
  }, [periodKey]);

  function navigate(next: { from: string; to: string }) {
    router.push(portfolioTimelineUrl(next, new Date()));
  }

  function persist(
    id: string,
    start: string,
    end: string,
    previous: { start: string; end: string },
    variant: PersistVariant = "drag",
  ) {
    const seq = nextDragSeq(id);
    const toastId = toastIdFor(id, variant);
    // Der Toast des jeweils anderen Pfads derselben Zeile ist damit überholt.
    const staleToastId = toastIdFor(id, variant === "drag" ? "undo" : "drag");
    pendingDragIdsRef.current.add(id);
    setItems((rows) =>
      rows.map((r) => (r.id === id ? { ...r, plannedStart: start, plannedEnd: end } : r)),
    );
    startTransition(async () => {
      const result = await updateProjectPlanDates({ id, start, end });

      // Zwischenzeitlich ist ein neuerer Zug auf derselben Zeile gestartet —
      // dessen Ergebnis zählt, diese (überholte) Antwort wird verworfen. Der
      // `pendingDragIdsRef`-Eintrag bleibt in dem Fall bewusst stehen: der
      // neuere, noch laufende Zug räumt ihn selbst ab, sobald er fertig ist.
      if (dragSeqRef.current.get(id) !== seq) return;
      pendingDragIdsRef.current.delete(id);

      if (!result.ok) {
        setItems((rows) =>
          rows.map((r) =>
            r.id === id
              ? { ...r, plannedStart: previous.start, plannedEnd: previous.end }
              : r,
          ),
        );
        // Der Brief legt genau sechs i18n-Schlüssel fest (kein eigener Text je
        // Fehlerschlüssel) — result.error trotzdem zumindest in die Konsole
        // loggen, statt ihn stillschweigend zu verwerfen. Eigene Meldungen je
        // Schlüssel (FORBIDDEN/INVALID_DATE/END_BEFORE_START/NOT_FOUND/
        // UPDATE_FAILED) würden neue i18n-Schlüssel in acht Sprachen
        // erfordern — bewusst zurückgestellt (Review Fix-Runde 1, nachrangiger
        // Punkt).
        console.warn("updateProjectPlanDates fehlgeschlagen:", result.error);
        appToast.dismiss(staleToastId);
        openToastIdsRef.current.delete(staleToastId);
        openToastIdsRef.current.add(toastId);
        appToast.error(t("projectPortfolio.timeline.saveFailed"), { id: toastId });
        return;
      }
      appToast.dismiss(staleToastId);
      openToastIdsRef.current.delete(staleToastId);
      openToastIdsRef.current.add(toastId);
      appToast.success(t("projectPortfolio.timeline.saved"), {
        id: toastId,
        action: {
          label: t("projectPortfolio.timeline.undo"),
          onClick: () =>
            persist(
              id,
              previous.start,
              previous.end,
              { start, end },
              variant === "drag" ? "undo" : "drag",
            ),
        },
      });
    });
  }

  function onDragEnd(event: DragEndEvent) {
    const [mode, id] = String(event.active.id).split(":");
    if (!isDragMode(mode)) return;
    const row = items.find((r) => r.id === id);
    if (!row?.plannedStart || !row.plannedEnd) return;

    const trackWidth = trackRef.current?.getBoundingClientRect().width ?? 0;
    const days = pxDeltaToDays(event.delta.x, trackWidth, axis.totalDays);
    const next = applyDragToPlanDates(mode, row.plannedStart, row.plannedEnd, days);
    if (!next) return;

    persist(id, next.start, next.end, {
      start: row.plannedStart,
      end: row.plannedEnd,
    });
  }

  const scopePopover = (
    <PortfolioTimelineScopePopover
      monthFrom={monthFrom}
      monthTo={monthTo}
      filtersActive={filtersActive}
      onMonthFromChange={(month) => navigate({ from: month, to: month > monthTo ? month : monthTo })}
      onMonthToChange={(month) => navigate({ from: month < monthFrom ? month : monthFrom, to: month })}
    />
  );

  if (items.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 justify-end">{scopePopover}</div>
        <div className={cn(OVERVIEW_PANEL_SURFACE_CLASS, "p-6 text-sm text-muted-foreground")}>
          {t("projectPortfolio.timeline.empty")}
        </div>
      </div>
    );
  }

  const rowList = (
    <>
      {items.map((row) => {
        const timeline = resolveProjectTimeline({
          plannedStart: row.plannedStart,
          plannedEnd: row.plannedEnd,
          actualStart: row.actualStart,
          actualEnd: row.actualEnd,
          window: { startMs: axis.startMs, endMs: axis.endMs },
        });

        return (
          <div key={row.id} className="flex border-t border-border/60 hover:bg-muted/40">
            <div
              className={cn(
                NAME_COL_CLASS,
                NAME_COL_STICKY_CLASS,
                "min-w-0 bg-[var(--shell-card-bg)] py-2",
              )}
            >
              <Link
                href={`/dashboard/projects/${row.id}`}
                className="block truncate text-sm hover:underline"
              >
                {row.name}
              </Link>
              {row.customerName ? (
                <span className="block truncate text-xs text-muted-foreground">
                  {row.customerName}
                </span>
              ) : null}
            </div>
            {timeline ? (
              // Hover-Karte auf der gesamten Zeitachsen-Zelle statt auf dem
              // Balken (Abschluss-Review I4). Plan- und Ist-Termine waren auf
              // dieser Seite sonst nirgends ablesbar. Auslöser ist bewusst die
              // Zelle und nicht der Balken: Die Ziehgriffe liegen als
              // Geschwister ÜBER dem Balken und deckeln ihn für verwaltende
              // Nutzer vollständig ab — ein Auslöser am Balken bliebe für sie
              // wirkungslos. Als Nachfahren der Zelle lassen die Griffe deren
              // Hover-Ereignisse dagegen ungehindert durch, ganz ohne Eingriff
              // in die z-Ebenen (Muster: ProjectTimelineBar.tsx, dort ebenfalls
              // HoverCardTrigger per render-Prop + ProjectTimelineHoverContent).
              <HoverCard>
                <HoverCardTrigger
                  delay={150}
                  closeDelay={80}
                  render={<div className="relative min-w-0 flex-1 px-0 py-3" />}
                >
                  <ProjectTimelineBarVisual timeline={timeline} ariaLabel={row.name} />
                  <ProjectTimelineMilestoneMarkers
                    milestones={row.milestones}
                    axis={axis}
                  />
                  {canManage ? (
                    <ProjectTimelineDragHandles
                      projectId={row.id}
                      leftPct={timeline.layout.planLeftPct}
                      widthPct={timeline.layout.planWidthPct}
                      // Auf der gemeinsamen Achse werden Plan-Start/-Ende am
                      // Fensterrand geklemmt (siehe resolveProjectTimeline).
                      // Liegt das echte Datum außerhalb des sichtbaren
                      // Fensters, sitzt der Randgriff auf einer Position, die
                      // gar nicht dem echten Datum entspricht — ein Zug dort
                      // würde ein unsichtbares Datum verschieben, ohne dass
                      // sich der Balken sichtbar bewegt (Review Fix-Runde 1,
                      // IMPORTANT 7). Der Griff entfällt in dem Fall; der
                      // Move-Griff bleibt, weil er beide Enden gleich
                      // verschiebt und damit nie eine unsichtbare Änderung
                      // versteckt.
                      hideStartHandle={timeline.planStart.getTime() < axis.startMs}
                      hideEndHandle={timeline.planEnd.getTime() > axis.endMs}
                    />
                  ) : null}
                </HoverCardTrigger>
                <HoverCardContent
                  side="top"
                  align="center"
                  sideOffset={6}
                  className="w-72 p-3"
                >
                  <ProjectTimelineHoverContent timeline={timeline} />
                </HoverCardContent>
              </HoverCard>
            ) : (
              <div className="relative min-w-0 flex-1 px-0 py-3">
                <span className="px-3 text-xs text-muted-foreground">
                  {t("projectPortfolio.timeline.noPeriod")}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 justify-end">{scopePopover}</div>
      {/*
        Getrennte Kopfzeile + eigenständig scrollender Körper — dasselbe
        Split-Header-Layout, das `AppTable` innerhalb eines
        `ListBrowseTableSlot` fährt (app-table.tsx, browseLayout-Zweig).
        Vorher hing `sticky top-0` an der Kopfzeile innerhalb eines
        `overflow-x-auto`-Divs, das vertikal gar nicht scrollt: Der echte
        vertikale Scroller lag vier Ebenen höher, die Kopfzeile scrollte
        deshalb mit weg (Abschluss-Review I1).
      */}
      <ListBrowseTableSlot>
        <div
          className={cn(
            OVERVIEW_PANEL_SURFACE_CLASS,
            "flex h-fit max-h-full w-full min-w-0 flex-col overflow-hidden",
          )}
        >
          <div
            ref={headerScrollRef}
            data-slot={LIST_TABLE_HEADER_SCROLL_SLOT}
            className={cn(LIST_TABLE_HEADER_SCROLL_CLASS, LIST_TABLE_HEADER_BG_CLASS)}
            // Reserviert exakt die Breite der vertikalen Scrollbar des
            // Körpers — sonst ist der Kopfinhalt breiter als der Körper und
            // Monatsraster und Balken laufen um die Scrollbarbreite
            // auseinander (Muster aus AppTable).
            style={{ paddingRight: verticalScrollbarInset }}
          >
            <div className="flex min-w-[48rem]">
              <div
                className={cn(
                  NAME_COL_CLASS,
                  NAME_COL_STICKY_CLASS,
                  LIST_TABLE_HEADER_BG_CLASS,
                  "flex items-center text-xs font-medium text-muted-foreground",
                )}
              >
                {t("projectPortfolio.timeline.projectColumn")}
              </div>
              <div ref={trackRef} className="relative min-w-0 flex-1">
                <ProjectTimelineScaleHeader months={axis.months} />
              </div>
            </div>
          </div>

          <div
            ref={bodyScrollRef}
            className="min-h-0 overflow-x-auto overflow-y-auto overscroll-contain"
          >
            <div className="min-w-[48rem]">
              {canManage ? (
                // Feste id: ohne sie erzeugt DndContext seinen
                // aria-describedby-Bezeichner über einen modulweiten Zähler,
                // der zwischen Server- und Client-Rendering auseinanderlaufen
                // kann (z. B. bei mehreren SSR-Durchläufen desselben
                // Dev-Server-Prozesses) — React meldet dann einen
                // Hydrations-Fehler und die ARIA-Referenz zeigt ins Leere
                // (Review Fix-Runde 1, IMPORTANT 4).
                <DndContext id="portfolio-timeline-drag" sensors={sensors} onDragEnd={onDragEnd}>
                  {rowList}
                </DndContext>
              ) : (
                rowList
              )}
            </div>
          </div>

          {truncated ? (
            <p className="shrink-0 border-t border-border/60 px-3 py-2 text-xs text-muted-foreground">
              {t("projectPortfolio.timeline.truncated", { count: items.length })}
            </p>
          ) : null}
        </div>
      </ListBrowseTableSlot>
    </div>
  );
}
