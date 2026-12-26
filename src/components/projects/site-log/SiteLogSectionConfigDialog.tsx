"use client";

import * as React from "react";
import { useT } from "@/i18n/useT";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass, formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";
import { siteLogSectionLabel } from "@/lib/projects/site-log-section-label";

export type SiteLogSectionConfig = {
  id: string;
  label: string | null;
  room: string | null;
  trade: string | null;
};

type Props = {
  open: boolean;
  section: SiteLogSectionConfig | null;
  sectionIndex?: number;
  saving?: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (input: { label: string; room: string; trade: string }) => Promise<void>;
  onDelete: () => Promise<void>;
};

export function SiteLogSectionConfigDialog({
  open,
  section,
  sectionIndex = 0,
  saving = false,
  onOpenChange,
  onSave,
  onDelete,
}: Props) {
  const t = useT();
  const [label, setLabel] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [trade, setTrade] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  React.useEffect(() => {
    if (!section) return;
    setLabel(section.label ?? "");
    setRoom(section.room ?? "");
    setTrade(section.trade ?? "");
  }, [section]);

  const displayTitle = section
    ? siteLogSectionLabel(section, t, sectionIndex)
    : t("projects.siteLog.plan.sectionConfig.title");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await onSave({ label: label.trim(), room: room.trim(), trade: trade.trim() });
    onOpenChange(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={formDialogContentClass}>
          <DialogHeader className="shrink-0">
            <DialogTitle>{displayTitle}</DialogTitle>
            <DialogDescription>
              {t("projects.siteLog.plan.sectionConfig.description")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="flex min-h-0 flex-1 flex-col">
            <ModalDialogBody variant="form">
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="section-label">
                    {t("projects.siteLog.plan.sectionConfig.label")}
                  </Label>
                  <Input
                    id="section-label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={t("projects.siteLog.plan.sectionConfig.labelPlaceholder")}
                    autoFocus
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="section-room">
                      {t("projects.siteLog.plan.sectionConfig.room")}
                    </Label>
                    <Input
                      id="section-room"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      placeholder={t("projects.siteLog.plan.sectionConfig.roomPlaceholder")}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="section-trade">
                      {t("projects.siteLog.plan.sectionConfig.trade")}
                    </Label>
                    <Input
                      id="section-trade"
                      value={trade}
                      onChange={(e) => setTrade(e.target.value)}
                      placeholder={t("projects.siteLog.plan.sectionConfig.tradePlaceholder")}
                    />
                  </div>
                </div>
              </div>
            </ModalDialogBody>

            <DialogFooter className={cn(formDialogFooterClass, "sm:justify-between")}>
              <Button
                type="button"
                variant="ghost"
                className="shrink-0 text-destructive hover:text-destructive"
                disabled={saving}
                onClick={() => setConfirmDelete(true)}
              >
                {t("projects.siteLog.plan.sectionConfig.delete")}
              </Button>
              <div className="flex shrink-0 flex-wrap gap-2 sm:ml-auto">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => onOpenChange(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={saving}>
                  {t("common.save")}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("projects.siteLog.plan.sectionConfig.deleteConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("projects.siteLog.plan.sectionConfig.deleteConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void onDelete().then(() => {
                setConfirmDelete(false);
                onOpenChange(false);
              })}
            >
              {t("projects.siteLog.plan.sectionConfig.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
