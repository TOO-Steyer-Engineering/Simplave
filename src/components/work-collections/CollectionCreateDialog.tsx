"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createCollection } from "@/app/(main)/dashboard/collections/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { useT } from "@/i18n/useT";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";
import { Routes } from "@/lib/routes";
import {
  formDialogBodyClass,
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";

export type CollectionProjectOption = {
  id: string;
  name: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectOptions: CollectionProjectOption[];
  showProjectSelect: boolean;
  presetProjectIds?: string[];
};

export function CollectionCreateDialog({
  open,
  onOpenChange,
  projectOptions,
  showProjectSelect,
  presetProjectIds,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [everyoneRead, setEveryoneRead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setProjectIds(presetProjectIds ?? []);
      setEveryoneRead(false);
      setError(null);
    }
  }, [open, presetProjectIds]);

  function resetAndClose() {
    setName("");
    setDescription("");
    setProjectIds([]);
    setEveryoneRead(false);
    setError(null);
    onOpenChange(false);
  }

  function toggleProject(projectId: string, checked: boolean) {
    setProjectIds((prev) =>
      checked ? [...prev, projectId] : prev.filter((id) => id !== projectId),
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(collectionsErrorMessage(t, "invalid_name"));
      return;
    }

    startTransition(async () => {
      const result = await createCollection({
        name: trimmedName,
        description: description.trim() || undefined,
        projectIds: projectIds.length > 0 ? projectIds : undefined,
        everyoneRead,
      });
      if (!result.ok) {
        setError(collectionsErrorMessage(t, result.error));
        return;
      }

      router.push(Routes.collections.collection(result.id));
      resetAndClose();
    });
  }

  return (
    <CreateSideSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
        else onOpenChange(next);
      }}
    >
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("collections.create")}</SheetTitle>
        <SheetDescription>{t("collections.subtitle")}</SheetDescription>
      </SheetHeader>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ModalDialogBody variant="form" inset="sheet">
          <div className={formDialogGridClass}>
            <div className={formDialogFieldClass}>
              <label className={formDialogFieldLabelClass} htmlFor="collection-create-name">
                {t("collections.name")}
              </label>
              <Input
                id="collection-create-name"
                className={formDialogControlClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className={formDialogFieldClass}>
              <label
                className={formDialogFieldLabelClass}
                htmlFor="collection-create-description"
              >
                {t("collections.description")}
              </label>
              <Textarea
                id="collection-create-description"
                className={formDialogControlClass}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>
            {showProjectSelect && projectOptions.length > 0 ? (
              <div className={`${formDialogFieldClass} md:col-span-2`}>
                <span className={formDialogFieldLabelClass}>
                  {t("collections.hub.projects")}
                </span>
                <div className={`${formDialogBodyClass} max-h-48 space-y-2 overflow-y-auto`}>
                  {projectOptions.map((project) => (
                    <label
                      key={project.id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        checked={projectIds.includes(project.id)}
                        onCheckedChange={(checked) =>
                          toggleProject(project.id, Boolean(checked))
                        }
                      />
                      <span>{project.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
            <div className={`${formDialogFieldClass} md:col-span-2`}>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={everyoneRead}
                  onCheckedChange={(checked) => setEveryoneRead(Boolean(checked))}
                />
                <span>{t("collections.everyoneCanRead")}</span>
              </label>
            </div>
            {error ? (
              <p className="text-sm text-destructive md:col-span-2" role="alert">{error}</p>
            ) : null}
          </div>
        </ModalDialogBody>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={resetAndClose} disabled={isPending}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={isPending}>
            {t("collections.create")}
          </Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
