"use client";

import { Button } from "@/components/ui/button";
import type { DocumentPreviewVm } from "@/lib/ai/document-task-types";
import { DOCUMENT_TASK_TYPE_LABELS } from "@/lib/ai/document-task-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

export function AiTaskPreviewCard({
  preview,
  disabled,
  onConfirm,
  onCancel,
}: {
  preview: DocumentPreviewVm;
  disabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const typeLabel = DOCUMENT_TASK_TYPE_LABELS[preview.taskType];
  const { currency } = useRegionalFormatters();
  const money = (major: number) => currency(Math.round(major * 100));
  return (
    <div className="mt-2 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3 text-sm">
      <div className="mb-2 font-medium">{typeLabel} — Vorschau</div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[var(--shell-text-secondary)]">
        <dt>Kunde</dt>
        <dd className="text-[var(--shell-text-primary)]">{preview.customerName}</dd>
        {preview.validUntil ? (
          <>
            <dt>Gültig bis</dt>
            <dd>{preview.validUntil}</dd>
          </>
        ) : null}
        {preview.issueDate ? (
          <>
            <dt>Rechnungsdatum</dt>
            <dd>{preview.issueDate}</dd>
          </>
        ) : null}
        {preview.dueDate ? (
          <>
            <dt>Fällig</dt>
            <dd>{preview.dueDate}</dd>
          </>
        ) : null}
        {preview.reason ? (
          <>
            <dt>Grund</dt>
            <dd>{preview.reason}</dd>
          </>
        ) : null}
      </dl>
      {preview.lines.length ? (
        <table className="mt-3 w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--shell-border-subtle)] text-left text-[var(--shell-text-secondary)]">
              <th className="py-1 pr-2">Position</th>
              <th className="py-1 pr-2 text-right">Menge</th>
              <th className="py-1 pr-2 text-right">Netto</th>
              <th className="py-1 text-right">Brutto</th>
            </tr>
          </thead>
          <tbody>
            {preview.lines.map((line, idx) => (
              <tr key={idx} className="border-b border-[var(--shell-border-subtle)]/50">
                <td className="py-1 pr-2">{line.description}</td>
                <td className="py-1 pr-2 text-right">
                  {line.quantity}
                  {line.unit ? ` ${line.unit}` : ""}
                </td>
                <td className="py-1 pr-2 text-right">{money(line.lineNet)}</td>
                <td className="py-1 text-right">{money(line.lineGross)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--shell-border-subtle)] pt-2 text-xs">
        <span>Netto: {money(preview.totalNet)}</span>
        <span>MwSt.: {money(preview.totalTax)}</span>
        <span className="font-medium">Brutto: {money(preview.totalGross)}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={disabled} onClick={onConfirm}>
          Als Entwurf erstellen
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </div>
  );
}
