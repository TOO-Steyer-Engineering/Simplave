"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InternalAnnouncementComposeForm } from "@/components/notifications/InternalAnnouncementComposeForm";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import { listInternalAnnouncementMembers } from "@/app/(main)/dashboard/notifications/actions";
import { useNotificationDialog } from "@/lib/notifications/notification-dialog-context";
import { formDialogContentClass, formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import type { TenantTaskAssigneeOption } from "@/lib/tasks/tenant-tasks-types";

export function InternalAnnouncementComposeDialog() {
  const t = useT();
  const { canSendInternalAnnouncement, composeOpen, setComposeOpen } = useNotificationDialog();
  const [members, setMembers] = useState<TenantTaskAssigneeOption[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!composeOpen || !canSendInternalAnnouncement) return;
    let cancelled = false;
    setLoadError(null);
    setMembers(null);
    void listInternalAnnouncementMembers().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setLoadError(t("dashboard.notifications.compose.errors.failed"));
        setMembers([]);
        return;
      }
      setMembers(result.members);
    });
    return () => {
      cancelled = true;
    };
  }, [canSendInternalAnnouncement, composeOpen, t]);

  if (!canSendInternalAnnouncement) return null;

  function close() {
    setComposeOpen(false);
  }

  return (
    <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
      <DialogContent className={formDialogContentClass} open={composeOpen}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("dashboard.notifications.compose.title")}</DialogTitle>
          <DialogDescription>{t("dashboard.notifications.compose.pageHint")}</DialogDescription>
        </DialogHeader>
        {members == null ? (
          <ModalDialogBody variant="form">
            <div className="flex min-h-40 flex-1 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              <p>{t("dashboard.notifications.compose.loadingMembers")}</p>
            </div>
          </ModalDialogBody>
        ) : loadError ? (
          <>
            <ModalDialogBody variant="form">
              <Alert variant="destructive">
                <AlertDescription>{loadError}</AlertDescription>
              </Alert>
            </ModalDialogBody>
            <DialogFooter className={formDialogFooterClass}>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.cancel")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <InternalAnnouncementComposeForm members={members} onSent={close} onCancel={close} />
        )}
      </DialogContent>
    </Dialog>
  );
}
