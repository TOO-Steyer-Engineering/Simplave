"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/database/browser";
import { useT } from "@/i18n/useT";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { SelectFieldSkeleton } from "@/components/ui/loading-skeletons";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";

type LegalEntityOption = {
  id: string;
  name: string;
  isPrimary: boolean;
};

type LegalEntitySelectorProps = {
  tenantId: string;
  value: string | null;
  onChange: (id: string | null) => void;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string | null;
  id?: string;
};

export function LegalEntitySelector({
  tenantId,
  value,
  onChange,
  disabled,
  readOnly,
  error,
  id = "legal-entity",
}: LegalEntitySelectorProps) {
  const t = useT();
  const [options, setOptions] = useState<LegalEntityOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data } = await supabase
        .from("hr_core_legal_entities")
        .select("id, name, is_primary")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("name");
      if (!cancelled && data) {
        setOptions(
          data.map((e) => ({
            id: e.id as string,
            name: (e.name as string) ?? "",
            isPrimary: Boolean(e.is_primary),
          })),
        );
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const shouldShow = options.length > 1 || (value !== null && value !== undefined);

  if (loading) {
    return (
      <div className={formDialogFieldStackClass}>
        <SelectFieldSkeleton />
      </div>
    );
  }
  if (!shouldShow) return null;

  return (
    <div className={formDialogFieldStackClass}>
      <Label htmlFor={id}>{t("company.legalEntitySelector.label")}</Label>
      <NativeSelect
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled || readOnly}
        className={formDialogControlClass}
        aria-invalid={error ? true : undefined}
      >
        <option value="">{t("company.legalEntitySelector.placeholder")}</option>
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.name}
            {opt.isPrimary ? ` (${t("company.legalEntitySelector.primaryBadge")})` : ""}
          </option>
        ))}
      </NativeSelect>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
