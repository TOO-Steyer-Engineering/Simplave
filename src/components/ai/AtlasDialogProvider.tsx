"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { TaskCreateDialog } from "@/components/tasks/TaskCreateDialog";
import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { loadAtlasTaskDialogOptions } from "@/lib/ai/atlas-dialog-options";
import { atlasDialogNavigateHref } from "@/lib/ai/atlas-dialog-href";
import { atlasDialogPrefillToCompose } from "@/lib/ai/atlas-mail-prefill";
import type { AtlasDialogId } from "@/lib/ai/atlas-follow-up";
import { useDocumentSummarizeDialog } from "@/lib/ai/document-summarize-dialog-context";
import type { TenantTaskAssigneeOption, TenantTaskLinkOption, TenantTaskLinkType } from "@/lib/tasks/tenant-tasks-types";
import { TENANT_TASK_LINK_TYPES } from "@/lib/tasks/tenant-task-links";

type AtlasDialogContextValue = {
  openAtlasDialog: (dialogId: AtlasDialogId, prefill: Record<string, string>) => void;
};

const AtlasDialogContext = React.createContext<AtlasDialogContextValue | null>(null);

/**
 * Globaler Stil-2-Handler der Atlas-Aktions-Schicht: öffnet bestehende
 * Erstell-Oberflächen vorausgefüllt (Dialog oder Deep-Link). Der Nutzer
 * bestätigt immer selbst — kein Auto-Speichern (Spec §4).
 */
export function AtlasDialogProvider({
  children,
  currentUserId,
}: {
  children: React.ReactNode;
  currentUserId: string;
}) {
  const router = useRouter();
  const mailCompose = useMailCompose();
  const documentSummarize = useDocumentSummarizeDialog();
  const [taskDialog, setTaskDialog] = React.useState<{
    open: boolean;
    defaults?: {
      title?: string;
      description?: string;
      dueDate?: string;
      linkedEntityType?: TenantTaskLinkType;
      linkedEntityId?: string;
    };
  }>({ open: false });
  const [assigneeOptions, setAssigneeOptions] = React.useState<TenantTaskAssigneeOption[]>([]);
  const [linkOptions, setLinkOptions] = React.useState<TenantTaskLinkOption[]>([]);
  const [canAssignToOthers, setCanAssignToOthers] = React.useState(false);

  // Erst laden, wenn Atlas den Aufgaben-Dialog öffnet: Als Server-Aktion beim
  // Seitenstart hielt der Aufruf auf jeder Seite die Navigation auf.
  const optionsLoadedRef = React.useRef(false);
  React.useEffect(() => {
    if (!taskDialog.open || optionsLoadedRef.current) return;
    optionsLoadedRef.current = true;
    void loadAtlasTaskDialogOptions().then((opts) => {
      setAssigneeOptions(opts.assigneeOptions);
      setLinkOptions(opts.linkOptions);
      setCanAssignToOthers(opts.canAssignToOthers);
    });
  }, [taskDialog.open]);

  const openAtlasDialog = React.useCallback(
    (dialogId: AtlasDialogId, prefill: Record<string, string>) => {
      if (dialogId === "task_create") {
        const linkType = TENANT_TASK_LINK_TYPES.includes(prefill.linkedEntityType as TenantTaskLinkType)
          ? (prefill.linkedEntityType as TenantTaskLinkType)
          : undefined;
        setTaskDialog({
          open: true,
          defaults: {
            title: prefill.title,
            description: prefill.description,
            dueDate: prefill.dueDate,
            ...(linkType ? { linkedEntityType: linkType } : {}),
            ...(prefill.linkedEntityId ? { linkedEntityId: prefill.linkedEntityId } : {}),
          },
        });
        return;
      }
      if (dialogId === "mail_compose" && mailCompose) {
        mailCompose.openCompose(atlasDialogPrefillToCompose(prefill));
        return;
      }
      if (dialogId === "document_summarize_open") {
        documentSummarize.setOpen(true);
        return;
      }
      const href = atlasDialogNavigateHref(dialogId, prefill);
      if (href) router.push(href);
    },
    [documentSummarize, mailCompose, router],
  );

  const value = React.useMemo(() => ({ openAtlasDialog }), [openAtlasDialog]);

  return (
    <AtlasDialogContext.Provider value={value}>
      {children}
      <TaskCreateDialog
        open={taskDialog.open}
        onOpenChange={(open) => setTaskDialog((prev) => ({ ...prev, open }))}
        assigneeOptions={assigneeOptions}
        linkOptions={linkOptions}
        currentUserId={currentUserId}
        canAssignToOthers={canAssignToOthers}
        defaults={taskDialog.defaults}
      />
    </AtlasDialogContext.Provider>
  );
}

export function useAtlasDialogOptional(): AtlasDialogContextValue | null {
  return React.useContext(AtlasDialogContext);
}
