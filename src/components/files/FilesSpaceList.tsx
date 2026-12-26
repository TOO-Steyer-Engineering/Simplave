"use client";

/**
 * Die vier Bereiche der Ablage: Persoenlich, Unternehmen, Geteilt mit mir,
 * Meine Freigaben.
 *
 * Beschriftet wird ausschliesslich mit `name` aus `/api/files/spaces`. Dieser
 * Wert ist dort schon uebersetzt worden, und zwar aus gutem Grund: der Name des
 * Unternehmens-Space traegt in oCIS die Mandanten-Kennung, und der persoenliche
 * traegt den Anzeigenamen aus der automatischen Anlage, der laut Messung
 * unbrauchbar ist. Diese Liste macht daraus nichts Eigenes -- sie zeigt, was
 * ankommt.
 *
 * `kind` waehlt nur das Symbol. Die Reihenfolge kommt aus der Antwort und wird
 * hier nicht sortiert: sie ist eine Aussage ueber die Bedeutung der Bereiche.
 * Am Rechner stehen die Bereiche als Shell-`ContextTabs` (siehe `FilesClient`);
 * `layout="tabs"` bleibt fuer Sonderfaelle, die Listen-Variante fuer die
 * Handy-Bereichswahl.
 */

import { Briefcase, Building2, Share2, User, Users } from "lucide-react";

import { StickySectionAnchorNav } from "@/components/ui/sticky-section-anchor-nav";
import { cn } from "@/lib/utils";

export type FilesSpaceKind = "personal" | "company" | "cases" | "shared" | "outgoing";

export type FilesSpace = {
  id: string;
  name: string;
  kind: FilesSpaceKind;
};

const ICON_BY_KIND = {
  personal: User,
  company: Building2,
  cases: Briefcase,
  shared: Users,
  outgoing: Share2,
} as const;

export function FilesSpaceList({
  spaces,
  selectedId,
  label,
  onSelect,
  layout = "list",
}: {
  spaces: FilesSpace[];
  selectedId: string | null;
  /** Zugaengliche Bezeichnung der Liste -- die Ueberschrift steht im Shell-Kopf. */
  label: string;
  onSelect: (space: FilesSpace) => void;
  /** `tabs`: eine Zeile oben, damit die Tabelle die volle Breite bekommt. */
  layout?: "list" | "tabs";
}) {
  if (layout === "tabs") {
    return (
      <StickySectionAnchorNav
        sticky={false}
        className="mb-0"
        ariaLabel={label}
        activeId={selectedId ?? ""}
        onAnchorClick={(_event, id) => {
          const space = spaces.find((candidate) => candidate.id === id);
          if (space) onSelect(space);
        }}
        anchors={spaces.map((space) => {
          const Icon = ICON_BY_KIND[space.kind];
          return {
            id: space.id,
            label: space.name,
            icon: <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />,
          };
        })}
      />
    );
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-1">
      {spaces.map((space) => {
        const Icon = ICON_BY_KIND[space.kind];
        const selected = space.id === selectedId;
        return (
          <li key={space.id}>
            <button
              type="button"
              aria-current={selected ? "true" : undefined}
              onClick={() => onSelect(space)}
              className={cn(
                "flex w-full min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm",
                selected
                  ? "bg-[var(--theme-badge-soft-bg)] font-medium text-company-primary"
                  : "text-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">{space.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
