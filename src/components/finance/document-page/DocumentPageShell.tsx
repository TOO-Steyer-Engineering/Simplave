import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";

/**
 * Gemeinsamer Aufbau aller Belegseiten (Angebot, Auftragsbestätigung, Rechnung …):
 * Kopf mit Zurück, Nummer, Status, Kunde/Betreff und den Aktionen des Status, darunter die
 * Eckdaten-Leiste, dann Inhalt links und eine schmale Spalte rechts (Verknüpfungen, Dateien,
 * Notizen). Technisches (Verlauf, Snapshot, Bank) liegt zugeklappt am Ende.
 */

export type DocumentPageFact = {
  id: string;
  label: ReactNode;
  value: ReactNode;
  /** Betrag: rechtsbündige Ziffern. */
  numeric?: boolean;
  tone?: "default" | "bad" | "ok";
};

export function DocumentPageShell({
  backHref,
  backLabel,
  number,
  status,
  statusLabel,
  subline,
  actions,
  facts,
  side,
  details,
  detailsLabel,
  notice,
  children,
  dataAttr,
}: {
  backHref: string;
  backLabel: string;
  /** Belegnummer (Text oder im Entwurf ein Eingabefeld). */
  number: ReactNode;
  status: string;
  statusLabel: string;
  subline?: ReactNode;
  actions?: ReactNode;
  facts: DocumentPageFact[];
  side?: ReactNode;
  details?: ReactNode;
  detailsLabel?: string;
  /** Hinweis-/Fehlerzeile direkt unter dem Kopf. */
  notice?: ReactNode;
  children: ReactNode;
  dataAttr?: string;
}) {
  return (
    <div
      // Volle Breite und Höhe des Inhaltsbereichs (hebt dessen p-2 auf), kein Rahmen um die Seite.
      className="-m-2 flex min-h-[calc(100%+1rem)] flex-1 flex-col bg-[var(--shell-card-bg)]"
      data-document-page={dataAttr ?? ""}
    >
      <header className="border-b border-[var(--shell-border-subtle)] px-5 pb-4 pt-3 sm:px-7">
        <Link
          href={backHref}
          data-document-back
          className="mb-2 inline-flex h-8 items-center gap-1 pr-2 text-sm text-[var(--theme-link)] no-underline hover:underline"
        >
          <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden />
          {backLabel}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-[280px] flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="m-0 font-mono text-[22px] leading-tight font-semibold tracking-tight" data-document-number>
                {number}
              </h1>
              <Badge variant={financeDocumentStatusBadgeVariant(status)} data-document-status={status}>
                {statusLabel}
              </Badge>
            </div>
            {subline ? (
              <div className="mt-1 line-clamp-2 text-sm text-[var(--shell-text-secondary)]">{subline}</div>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center justify-end gap-2" data-document-actions>
              {actions}
            </div>
          ) : null}
        </div>
      </header>

      {facts.length > 0 ? (
        <dl
          className="m-0 grid grid-cols-2 border-b border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] sm:grid-cols-3 lg:grid-cols-6"
          data-document-facts
        >
          {facts.map((fact) => (
            <div
              key={fact.id}
              className="min-w-0 border-r border-b border-[var(--shell-border-subtle)] px-5 py-3 last:border-r-0 sm:px-7 lg:border-b-0"
            >
              <dt className="mb-0.5 text-[11px] font-medium tracking-[0.06em] text-[var(--shell-text-muted)] uppercase">
                {fact.label}
              </dt>
              <dd
                className={cn(
                  "m-0 min-w-0 truncate text-[15px] font-semibold",
                  fact.numeric && "tabular-nums",
                  fact.tone === "bad" && "text-[var(--status-bad-fg)]",
                  fact.tone === "ok" && "text-[var(--status-ok-fg,var(--status-ok))]",
                )}
              >
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {notice ? <div className="border-b border-[var(--shell-border-subtle)] px-5 py-3 sm:px-7">{notice}</div> : null}

      {/* Seitenspalte erst ab breiten Bildschirmen; darunter stehen die Kacheln als Reihe unter dem
          Inhalt, damit die Positionstabelle ihre volle Breite behält. */}
      <div className={cn("grid flex-1 content-start gap-7 px-5 py-5 sm:px-7", side ? "min-[1700px]:grid-cols-[minmax(0,1fr)_300px]" : "")}>
        <div className="min-w-0 space-y-6" data-document-main>
          {children}
        </div>
        {side ? (
          <aside
            className="grid min-w-0 content-start gap-3.5 sm:grid-cols-2 lg:grid-cols-3 min-[1700px]:flex min-[1700px]:flex-col"
            data-document-side
          >
            {side}
          </aside>
        ) : null}
      </div>

      {details ? (
        <details className="group border-t border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)]" data-document-details>
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-5 py-3 text-sm text-[var(--shell-text-secondary)] sm:px-7 [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 transition-transform group-open:rotate-90" strokeWidth={1.5} aria-hidden />
            {detailsLabel}
          </summary>
          <div className="space-y-5 px-5 pb-6 sm:px-7">{details}</div>
        </details>
      ) : null}
    </div>
  );
}

/** Kachel in der rechten Spalte. */
export function DocumentSideCard({ title, children, dataAttr }: { title: string; children: ReactNode; dataAttr?: string }) {
  return (
    <section
      className="rounded-[6px] border border-[var(--shell-border-subtle)] px-3.5 py-3"
      data-document-side-card={dataAttr ?? ""}
    >
      <h3 className="m-0 mb-2 text-[13px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export type DocumentLink = {
  id: string;
  /** Art des verknüpften Belegs, z. B. „Angebot“. */
  label: string;
  number: string;
  href: string | null;
  statusLabel?: string | null;
};

/** „Verknüpft“: Angebot ↔ AB ↔ Rechnung ↔ Gutschrift/Mahnung/Lieferschein. */
export function DocumentLinksCard({ title, emptyLabel, links }: { title: string; emptyLabel: string; links: DocumentLink[] }) {
  return (
    <DocumentSideCard title={title} dataAttr="links">
      {links.length === 0 ? (
        <p className="m-0 text-[13px] text-[var(--shell-text-muted)]">{emptyLabel}</p>
      ) : (
        <ul className="m-0 list-none space-y-1 p-0">
          {links.map((link) => (
            <li key={`${link.label}-${link.id}`} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
              <span className="text-[var(--shell-text-muted)]">{link.label}</span>
              <span className="ml-auto min-w-0 truncate text-right">
                {link.href ? (
                  <Link href={link.href} className="ui-link font-mono">
                    {link.number}
                  </Link>
                ) : (
                  <span className="font-mono">{link.number}</span>
                )}
                {link.statusLabel ? (
                  <span className="ml-1.5 text-[var(--shell-text-muted)]">· {link.statusLabel}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DocumentSideCard>
  );
}
