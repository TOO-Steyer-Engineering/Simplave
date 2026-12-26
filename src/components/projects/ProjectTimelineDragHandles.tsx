"use client";

import { useDraggable } from "@dnd-kit/core";
import type { CSSProperties } from "react";
import { useT } from "@/i18n/useT";

function Handle({
  id,
  label,
  className,
  style,
}: {
  id: string;
  label: string;
  className: string;
  style: CSSProperties;
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-label={label}
      className={className}
      style={{
        ...style,
        // Nur waagerecht — @dnd-kit/modifiers wird bewusst nicht eingesetzt.
        transform: transform ? `translateX(${transform.x}px)` : undefined,
      }}
      {...listeners}
      {...attributes}
      // Überschreibt gezielt, was {...attributes} setzt (Review Fix-Runde 1,
      // IMPORTANT 6): dnd-kit registriert hier nur einen PointerSensor, kein
      // Keyboard-Sensor — Tab-Fokus, "draggable"-Rollenbeschreibung und die
      // (englische) Ansage "To pick up a draggable item, press space" würden
      // eine Tastaturbedienung vortäuschen, die es nicht gibt. Bei bis zu
      // 200 Zeilen wären das zudem bis zu 600 tote Tab-Stopps. Das Ziehen
      // bleibt bewusst mausgebunden; Tastaturnutzer ändern Plantermine
      // weiterhin über das Projektformular.
      tabIndex={-1}
      aria-roledescription={undefined}
      aria-describedby={undefined}
      // Review Fix-Runde 2, IMPORTANT N3: Ohne Tab-Fokus bleibt der Griff
      // trotzdem im Accessibility-Baum verzeichnet — ein Screenreader, der
      // per Browse-Modus/Elementliste durch die Seite geht (nicht nur per
      // Tab), listet ihn weiterhin als eigenständige, mit Enter/Leertaste
      // bedienbare Schaltfläche ("Zeitraum verschieben" / "Start ändern" /
      // "Ende ändern"), obwohl beides ins Leere liefe (reiner
      // PointerSensor). `aria-hidden` nimmt den Griff komplett aus dem
      // Accessibility-Baum — er bleibt ein rein mausbedientes Overlay über
      // dem bereits über `aria-label` beschrifteten Balken
      // (ProjectTimelineBarVisual); dessen Beschriftung ist davon unberührt.
      aria-hidden="true"
    />
  );
}

export function ProjectTimelineDragHandles({
  projectId,
  leftPct,
  widthPct,
  hideStartHandle,
  hideEndHandle,
}: {
  projectId: string;
  leftPct: number;
  widthPct: number;
  /**
   * Plan-Start liegt vor dem sichtbaren Achsenfenster (auf der gemeinsamen
   * Achse an 0 % geklemmt) — der Randgriff säße auf einer Position, die dem
   * echten Datum nicht entspricht, und ein Zug dort würde ein unsichtbares
   * Datum stillschweigend ändern. Griff entfällt in dem Fall.
   */
  hideStartHandle?: boolean;
  /** Analog für das Plan-Ende am rechten Fensterrand. */
  hideEndHandle?: boolean;
}) {
  const t = useT();
  return (
    <>
      <Handle
        id={`move:${projectId}`}
        label={t("projectPortfolio.timeline.moveHandle")}
        className="absolute top-0 z-30 h-full cursor-grab active:cursor-grabbing"
        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
      />
      {hideStartHandle ? null : (
        <Handle
          id={`start:${projectId}`}
          label={t("projectPortfolio.timeline.resizeStartHandle")}
          className="absolute top-0 z-40 h-full w-2 -translate-x-1/2 cursor-ew-resize"
          style={{ left: `${leftPct}%` }}
        />
      )}
      {hideEndHandle ? null : (
        <Handle
          id={`end:${projectId}`}
          label={t("projectPortfolio.timeline.resizeEndHandle")}
          className="absolute top-0 z-40 h-full w-2 -translate-x-1/2 cursor-ew-resize"
          style={{ left: `${leftPct + widthPct}%` }}
        />
      )}
    </>
  );
}
