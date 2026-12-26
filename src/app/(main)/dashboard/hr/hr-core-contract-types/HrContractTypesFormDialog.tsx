"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import {
  formDialogBodyClass,
  formDialogContentClass,
  formDialogFooterClass,
  formDialogGridClass,
} from "@/lib/ui/dialog-form-patterns";
import type { HrContractTypeFormData } from "./types";
import { HR_CONTRACT_TYPES_BASE } from "./types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  formData: HrContractTypeFormData;
  onFormDataChange: (data: HrContractTypeFormData) => void;
  onSave: () => void;
  saving?: boolean;
  editName?: string;
};

export function HrContractTypesFormDialog({
  open,
  onOpenChange,
  mode,
  formData,
  onFormDataChange,
  onSave,
  saving = false,
  editName,
}: Props) {
  const t = useT();
  const BASE = HR_CONTRACT_TYPES_BASE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader>
          <DialogTitle>
            {mode === "create"
              ? t(`${BASE}.form.createTitle`)
              : t(`${BASE}.form.editTitle`, { name: editName ?? "" })}
          </DialogTitle>
        </DialogHeader>
        <ModalDialogBody variant="form">
          <div className={formDialogBodyClass}>
            <div className={formDialogGridClass}>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.code`)}</div>
                <input
                  value={formData.code}
                  onChange={(e) => onFormDataChange({ ...formData, code: e.target.value })}
                  className="w-full rounded-[5px] border px-3 py-2"
                  placeholder={t(`${BASE}.form.codePlaceholder`)}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.name`)}</div>
                <input
                  value={formData.name}
                  onChange={(e) => onFormDataChange({ ...formData, name: e.target.value })}
                  className="w-full rounded-[5px] border px-3 py-2"
                  placeholder={t(`${BASE}.form.namePlaceholder`)}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.category`)}</div>
                <NativeSelect
                  value={formData.category}
                  onChange={(e) => onFormDataChange({ ...formData, category: e.target.value })}
                  className="w-full rounded-[5px] border px-3 py-2"
                >
                  <option value="STANDARD">{t(`${BASE}.options.category.STANDARD`)}</option>
                  <option value="STUDENT">{t(`${BASE}.options.category.STUDENT`)}</option>
                  <option value="TRAINEE">{t(`${BASE}.options.category.TRAINEE`)}</option>
                  <option value="EXTERNAL">{t(`${BASE}.options.category.EXTERNAL`)}</option>
                </NativeSelect>
              </label>
              <label className="text-sm col-span-full">
                <div className="mb-1 font-medium">{t(`${BASE}.form.description`)}</div>
                <input
                  value={formData.description ?? ""}
                  onChange={(e) =>
                    onFormDataChange({ ...formData, description: e.target.value || null })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                  placeholder={t(`${BASE}.form.descriptionPlaceholder`)}
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.payType`)}</div>
                <NativeSelect
                  value={formData.pay_type}
                  onChange={(e) => onFormDataChange({ ...formData, pay_type: e.target.value })}
                  className="w-full rounded-[5px] border px-3 py-2"
                >
                  <option value="SALARY">{t(`${BASE}.options.payType.SALARY`)}</option>
                  <option value="HOURLY">{t(`${BASE}.options.payType.HOURLY`)}</option>
                  <option value="TRAINING">{t(`${BASE}.options.payType.TRAINING`)}</option>
                  <option value="UNPAID">{t(`${BASE}.options.payType.UNPAID`)}</option>
                </NativeSelect>
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.standardHours`)}</div>
                <input
                  type="number"
                  step="0.5"
                  value={formData.default_weekly_hours ?? ""}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      default_weekly_hours: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.minHours`)}</div>
                <input
                  type="number"
                  step="0.5"
                  value={formData.min_weekly_hours ?? ""}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      min_weekly_hours: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.maxHours`)}</div>
                <input
                  type="number"
                  step="0.5"
                  value={formData.max_weekly_hours ?? ""}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      max_weekly_hours: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.workdaysPerWeek`)}</div>
                <input
                  type="number"
                  value={formData.default_work_days}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      default_work_days: parseInt(e.target.value) || 5,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.vacationDays`)}</div>
                <input
                  type="number"
                  value={formData.vacation_entitlement_days ?? ""}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      vacation_entitlement_days: e.target.value ? parseInt(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                />
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.vacationCalc`)}</div>
                <NativeSelect
                  value={formData.vacation_calculation}
                  onChange={(e) =>
                    onFormDataChange({ ...formData, vacation_calculation: e.target.value })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                >
                  <option value="FULL">{t(`${BASE}.options.vacationCalc.FULL`)}</option>
                  <option value="PRORATA_HOURS">{t(`${BASE}.options.vacationCalc.PRORATA_HOURS`)}</option>
                  <option value="PRORATA_DAYS">{t(`${BASE}.options.vacationCalc.PRORATA_DAYS`)}</option>
                  <option value="NONE">{t(`${BASE}.options.vacationCalc.NONE`)}</option>
                </NativeSelect>
              </label>
              <label className="text-sm">
                <div className="mb-1 font-medium">{t(`${BASE}.form.monthlyLimit`)}</div>
                <input
                  type="number"
                  step="0.01"
                  value={formData.monthly_limit ?? ""}
                  onChange={(e) =>
                    onFormDataChange({
                      ...formData,
                      monthly_limit: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-[5px] border px-3 py-2"
                  placeholder={t(`${BASE}.form.monthlyLimitPlaceholder`)}
                />
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { key: "overtime_allowed", labelKey: `${BASE}.form.overtimeAllowed` },
                { key: "flextime_allowed", labelKey: `${BASE}.form.flexTimeAllowed` },
                { key: "night_work_allowed", labelKey: `${BASE}.form.nightWorkAllowed` },
                { key: "weekend_work_allowed", labelKey: `${BASE}.form.weekendWorkAllowed` },
                { key: "requires_student_status", labelKey: `${BASE}.form.studentStatusRequired` },
                { key: "requires_training_plan", labelKey: `${BASE}.form.trainingPlanRequired` },
                { key: "requires_supervisor", labelKey: `${BASE}.form.supervisorRequired` },
                { key: "is_limited_term", labelKey: `${BASE}.form.fixedTerm` },
              ].map(({ key, labelKey }) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={!!formData[key as keyof HrContractTypeFormData]}
                    onCheckedChange={(checked) =>
                      onFormDataChange({ ...formData, [key]: Boolean(checked) })
                    }
                  />
                  <span>{t(labelKey)}</span>
                </label>
              ))}
            </div>
          </div>
        </ModalDialogBody>
        <DialogFooter className={formDialogFooterClass}>
          <Button variant="outline" size="sm" type="button" onClick={() => onOpenChange(false)}>
            {t(`${BASE}.form.cancel`)}
          </Button>
          <Button variant="default" size="sm" type="button" onClick={onSave} disabled={saving}>
            {mode === "create" ? t("common.create") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
