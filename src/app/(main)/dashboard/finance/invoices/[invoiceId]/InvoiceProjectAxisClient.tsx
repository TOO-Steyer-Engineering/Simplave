"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import {
  decideFinanceInvoiceProjectApproval,
  updateInvoiceProject,
} from "@/app/(main)/dashboard/finance/invoices/actions";
import type { FinanceInvoiceProjectApprovalState } from "@/lib/finance/finance-invoice-project-approval";

type Props = {
  invoiceId: string;
  status: string;
  projectId: string | null;
  projectLabel: string | null;
  approvalState: FinanceInvoiceProjectApprovalState | null;
  canWrite: boolean;
  canProjectApprove: boolean;
  projects: Array<{ id: string; name: string; code: string | null }>;
};

export function InvoiceProjectAxisClient({
  invoiceId,
  status,
  projectId,
  projectLabel,
  approvalState,
  canWrite,
  canProjectApprove,
  projects,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projectId ?? "");

  const isDraft = status === "draft";

  function applyProject() {
    startTransition(async () => {
      const res = await updateInvoiceProject({
        invoice_id: invoiceId,
        project_id: selectedProjectId.trim() || null,
      });
      if (!res.ok) {
        window.alert(res.error === "PROJECT_INVALID" ? t("finance.invoices.projectAxis.errorProject") : res.error);
        return;
      }
      router.refresh();
    });
  }

  function decide(decision: "approve" | "reject") {
    startTransition(async () => {
      const res = await decideFinanceInvoiceProjectApproval({ invoice_id: invoiceId, decision });
      if (!res.ok) {
        window.alert(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="ui-section space-y-3 p-4">
      <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
        {t("finance.invoices.projectAxis.title")}
      </h2>
      <p className="text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.projectAxis.hint")}</p>

      {projectId ? (
        <div className="space-y-2 text-sm">
          <p>
            <span className="font-medium text-[var(--shell-text-secondary)]">{t("finance.invoices.projectAxis.linked")}: </span>
            <Link href={Routes.projects.project(projectId)} className="ui-link font-medium">
              {projectLabel ?? projectId}
            </Link>
          </p>
          <p>
            <Link href={Routes.projects.projectCommercials(projectId)} className="ui-link text-xs">
              {t("finance.invoices.projectAxis.linkProjectCommercials")}
            </Link>
          </p>
          <p className="text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.projectAxis.financeExecutionReminder")}</p>
        </div>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("finance.invoices.projectAxis.none")}</p>
      )}

      {isDraft && canWrite ? (
        <div className="flex flex-wrap items-end gap-2 border-t border-[var(--shell-border-subtle)] pt-3">
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("finance.invoices.projectAxis.selectLabel")}
            </label>
            <NativeSelect
              className="mt-1 min-w-[14rem]"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              disabled={pending}
            >
              <option value="">{t("finance.invoices.projectAxis.noneOption")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code ? `${p.code} — ${p.name}` : p.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button variant="default" size="sm" type="button" disabled={pending} onClick={applyProject}>
            {pending ? t("finance.invoices.projectAxis.saving") : t("finance.invoices.projectAxis.apply")}
          </Button>
        </div>
      ) : null}

      {projectId && approvalState == null ? (
        <div className="border-t border-[var(--shell-border-subtle)] pt-3">
          <p className="text-xs font-medium text-[var(--shell-text-secondary)]">{t("finance.invoices.projectAxis.approvalTitle")}</p>
          <p className="mt-1 text-xs text-[var(--status-warn-fg)]">{t("finance.invoices.projectAxis.approvalRecordMissing")}</p>
        </div>
      ) : null}

      {projectId && approvalState ? (
        <div className="border-t border-[var(--shell-border-subtle)] pt-3">
          <p className="text-xs font-medium text-[var(--shell-text-secondary)]">{t("finance.invoices.projectAxis.approvalTitle")}</p>
          <p className="mt-1 text-sm">
            <span
              className={`rounded px-2 py-0.5 text-xs ${
                approvalState === "approved"
                  ? "ui-status ui-status--ok"
                  : approvalState === "rejected"
                    ? "ui-status ui-status--bad"
                    : "ui-status ui-status--warn"
              }`}
            >
              {approvalState === "approved"
                ? t("finance.invoices.projectAxis.state.approved")
                : approvalState === "rejected"
                  ? t("finance.invoices.projectAxis.state.rejected")
                  : t("finance.invoices.projectAxis.state.pending")}
            </span>
          </p>
          {canProjectApprove && approvalState !== "approved" ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" type="button" disabled={pending} onClick={() => decide("approve")}
                className="rounded-[5px] border border-[var(--status-ok)] bg-[var(--status-ok-bg)] px-3 py-1.5 text-sm text-[var(--status-ok-fg)] hover:bg-[var(--status-ok-bg)] disabled:opacity-50"
              >
                {t("finance.invoices.projectAxis.approve")}
              </Button>
              <button
                type="button"
                disabled={pending}
                onClick={() => decide("reject")}
                className="rounded-[5px] border border-[var(--status-bad)] bg-[var(--status-bad-bg)] px-3 py-1.5 text-sm text-[var(--status-bad-fg)] hover:bg-[var(--status-bad-bg)] disabled:opacity-50"
              >
                {t("finance.invoices.projectAxis.reject")}
              </button>
            </div>
          ) : null}
          {!canProjectApprove && projectId ? (
            <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{t("finance.invoices.projectAxis.notEligible")}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
