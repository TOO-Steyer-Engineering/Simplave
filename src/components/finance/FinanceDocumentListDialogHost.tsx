"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { EffectiveRegionalSettings } from "@/lib/regional";
import type { FinanceCoreDocumentKind } from "@/lib/finance/finance-core-document-kind";
import { useRouter } from "next/navigation";
import { deleteFinanceDraftDocument } from "@/app/(main)/dashboard/finance/_actions/finance-draft-delete";
import { FinanceDocumentDetailDialog } from "@/components/finance/FinanceDocumentDetailDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";

export type FinanceDocumentDialogTarget = {
  kind: FinanceCoreDocumentKind;
  documentId: string;
};

type FinanceDocumentListDialogContextValue = {
  openDocument: (target: FinanceDocumentDialogTarget) => void;
  /** Nur mit finance.manage: Entwürfe ganz löschen. */
  canDeleteDrafts: boolean;
  requestDeleteDraft: (target: FinanceDocumentDialogTarget) => void;
};

const FinanceDocumentListDialogContext = createContext<FinanceDocumentListDialogContextValue | null>(
  null,
);

export function FinanceDocumentListDialogHost({
  children,
  regionalSettings,
  canWrite = false,
  canDeleteDrafts = false,
}: {
  children: ReactNode;
  regionalSettings: EffectiveRegionalSettings;
  canWrite?: boolean;
  canDeleteDrafts?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [target, setTarget] = useState<FinanceDocumentDialogTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinanceDocumentDialogTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const requestDeleteDraft = useCallback((next: FinanceDocumentDialogTarget) => {
    setDeleteTarget(next);
  }, []);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await deleteFinanceDraftDocument(deleteTarget.kind, deleteTarget.documentId);
    setDeleting(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    setDeleteTarget(null);
    appToast.success(t("financeDrafts.deleted"));
    router.refresh();
  }

  const openDocument = useCallback((next: FinanceDocumentDialogTarget) => {
    setTarget(next);
  }, []);

  const value = useMemo(
    () => ({ openDocument, canDeleteDrafts, requestDeleteDraft }),
    [openDocument, canDeleteDrafts, requestDeleteDraft],
  );

  return (
    <FinanceDocumentListDialogContext.Provider value={value}>
      {children}
      <FinanceDocumentDetailDialog
        target={target}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        regionalSettings={regionalSettings}
        canWrite={canWrite}
      />
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("financeDrafts.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("financeDrafts.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
              {t("financeDrafts.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FinanceDocumentListDialogContext.Provider>
  );
}

export function useFinanceDocumentListDialog() {
  const ctx = useContext(FinanceDocumentListDialogContext);
  if (!ctx) {
    throw new Error("useFinanceDocumentListDialog must be used within FinanceDocumentListDialogHost");
  }
  return ctx;
}
