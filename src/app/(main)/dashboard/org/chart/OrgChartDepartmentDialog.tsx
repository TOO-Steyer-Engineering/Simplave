"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { appToast } from "@/lib/ui/app-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { formDialogControlClass, formDialogFieldClass, formDialogFieldLabelClass } from "@/lib/ui/dialog-form-patterns";
import {
  createOrgDepartment,
  deleteOrgDepartment,
  updateOrgDepartment,
  type OrgDepartmentActionResult,
} from "./_actions/org-chart-departments";
import { collectDescendantIds, listDepartmentsForSelect } from "./_lib/org-chart-tree";
import type { OrgChartDepartment, OrgChartPerson } from "./_lib/org-chart-types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = neue Abteilung anlegen. */
  department: OrgChartDepartment | null;
  departments: OrgChartDepartment[];
  people: OrgChartPerson[];
};

type FormState = {
  name: string;
  code: string;
  parentDepartmentId: string;
  headEmployeeId: string;
};

const fieldClass = formDialogFieldClass;
const labelClass = formDialogFieldLabelClass;

export function OrgChartDepartmentDialog({
  open,
  onOpenChange,
  department,
  departments,
  people,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState<FormState>({
    name: "",
    code: "",
    parentDepartmentId: "",
    headEmployeeId: "",
  });
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setForm({
        name: department?.name ?? "",
        code: department?.code ?? "",
        parentDepartmentId: department?.parentDepartmentId ?? "",
        headEmployeeId: department?.headEmployeeId ?? "",
      });
    }
  }, [open, department]);

  const parentOptions = useMemo(() => {
    const excluded = department
      ? collectDescendantIds(departments, department.id).add(department.id)
      : new Set<string>();
    return listDepartmentsForSelect(departments).filter((d) => !excluded.has(d.id));
  }, [departments, department]);

  const memberCount = department
    ? people.filter((p) => p.departmentId === department.id).length
    : 0;

  function errorMessage(result: Extract<OrgDepartmentActionResult, { ok: false }>): string {
    switch (result.error) {
      case "cycle":
        return t("orgChart.toast.cycle");
      case "duplicate_name":
        return t("orgChart.toast.duplicateName");
      case "name_required":
        return t("orgChart.toast.nameRequired");
      default:
        return t("orgChart.toast.error");
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = department
        ? await updateOrgDepartment({
            id: department.id,
            name: form.name,
            code: form.code,
            parentDepartmentId: form.parentDepartmentId || null,
            headEmployeeId: form.headEmployeeId || null,
          })
        : await createOrgDepartment({
            name: form.name,
            code: form.code,
            parentDepartmentId: form.parentDepartmentId || null,
            headEmployeeId: form.headEmployeeId || null,
          });
      if (!result.ok) {
        appToast.error(errorMessage(result));
        return;
      }
      appToast.success(department ? t("orgChart.toast.saved") : t("orgChart.toast.created"));
      router.refresh();
      onOpenChange(false);
    });
  }

  function onDelete() {
    if (!department) return;
    startTransition(async () => {
      const result = await deleteOrgDepartment({ id: department.id });
      if (!result.ok) {
        appToast.error(errorMessage(result));
        return;
      }
      appToast.success(t("orgChart.toast.deleted"));
      router.refresh();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        open={open}
        showFullscreenButton={false}
        className="gap-4 sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>
            {department ? t("orgChart.dialog.editTitle") : t("orgChart.dialog.createTitle")}
          </DialogTitle>
          {department && memberCount > 0 ? (
            <DialogDescription>
              {t("orgChart.dialog.membersHint", { count: memberCount })}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">
              {t("orgChart.dialog.structureHint")}
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
            <label className={fieldClass}>
              <span className={labelClass}>{t("orgChart.dialog.name")}</span>
              <Input
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                required
                autoFocus
              />
            </label>
            <label className={fieldClass}>
              <span className={labelClass}>{t("orgChart.dialog.code")}</span>
              <Input
                value={form.code}
                onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
                placeholder={t("orgChart.dialog.codePlaceholder")}
                maxLength={16}
                autoCapitalize="characters"
              />
            </label>
          </div>
          <label className={fieldClass}>
            <span className={labelClass}>{t("orgChart.dialog.parent")}</span>
            <NativeSelect
              value={form.parentDepartmentId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, parentDepartmentId: e.target.value }))
              }
              className={formDialogControlClass}
            >
              <option value="">{t("orgChart.dialog.parentNone")}</option>
              {parentOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {`${"\u00A0\u00A0".repeat(d.depth)}${d.name}`}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className={fieldClass}>
            <span className={labelClass}>{t("orgChart.dialog.head")}</span>
            <NativeSelect
              value={form.headEmployeeId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, headEmployeeId: e.target.value }))
              }
              className={formDialogControlClass}
            >
              <option value="">{t("orgChart.dialog.headNone")}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName}, {p.firstName}
                </option>
              ))}
            </NativeSelect>
          </label>
          <DialogFooter className={department ? "sm:justify-between" : undefined}>
            {department ? (
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button type="button" variant="outline" disabled={isPending} />
                  }
                >
                  {t("common.delete")}
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("orgChart.dialog.deleteTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("orgChart.dialog.deleteDescription", { name: department.name })}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>{t("common.cancel")}</AlertDialogCancel>
                    <AlertDialogAction
                      type="button"
                      variant="destructive"
                      disabled={isPending}
                      onClick={onDelete}
                    >
                      {t("common.delete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            <div className="flex w-full flex-row flex-nowrap items-center gap-2 [&>button]:min-w-0 [&>button]:flex-1 sm:[&>button]:flex-none">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={isPending}>
                {t("common.save")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
