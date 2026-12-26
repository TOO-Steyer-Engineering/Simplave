import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import type { PartyTaxIdSlotOverride } from "@/lib/finance/party-tax-id-profile";
import {
  type PartyCustomFieldDef,
  type PartyCustomFieldModule,
  type PartyCustomFieldType,
} from "./actions";
import { PartyFieldsSettingsClient } from "./PartyFieldsSettingsClient";

const DEFAULT_COUNTRY = "DE";
const PARTY_MODULES = ["customers", "vendors"] as const;
const PARTY_TYPES = ["text", "number", "date", "boolean", "select"] as const;

function mapCustomFieldRow(row: {
  id: string;
  module: string;
  field_key: string;
  field_type: string;
  label: string;
  is_required: boolean | null;
  is_active: boolean | null;
}): PartyCustomFieldDef | null {
  if (!(PARTY_MODULES as readonly string[]).includes(row.module)) return null;
  if (!(PARTY_TYPES as readonly string[]).includes(row.field_type)) return null;
  return {
    id: row.id,
    module: row.module as PartyCustomFieldModule,
    field_key: row.field_key,
    field_type: row.field_type as PartyCustomFieldType,
    label: row.label,
    is_required: Boolean(row.is_required),
    is_active: row.is_active !== false,
  };
}

export default async function PartyFieldsSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  if (!(await hasAnyPermission(supabase, ["settings.manage", "custom_fields.manage"]))) {
    redirect("/dashboard?error=forbidden");
  }

  const { data: overrideRows } = await supabase
    .schema("finance")
    .from("tenant_tax_id_profile_overrides")
    .select("slot, label_override, required_override, enabled")
    .eq("country_code", DEFAULT_COUNTRY)
    .order("slot", { ascending: true });

  const initialOverrides: PartyTaxIdSlotOverride[] = [];
  for (const row of overrideRows ?? []) {
    const slot = Number(row.slot);
    if (slot !== 1 && slot !== 2 && slot !== 3 && slot !== 4) continue;
    initialOverrides.push({
      slot: slot as 1 | 2 | 3 | 4,
      labelOverride: row.label_override ?? null,
      requiredOverride: row.required_override ?? null,
      enabled: row.enabled !== false,
    });
  }

  const { data: customFieldRows } = await supabase
    .schema("finance_plus")
    .from("custom_fields")
    .select("id, module, field_key, field_type, label, is_required, is_active")
    .in("module", [...PARTY_MODULES])
    .order("module", { ascending: true })
    .order("label", { ascending: true });

  const initialCustomFields: PartyCustomFieldDef[] = (customFieldRows ?? [])
    .map((row) => mapCustomFieldRow(row))
    .filter((row): row is PartyCustomFieldDef => row != null);

  const { t } = await getServerTranslator();

  return (
    <TreePageMain>
      <TreePageHeader
        title={t("financePartyFields.title")}
        description={t("financePartyFields.subtitle")}
      />
      <TreePageSection variant="structured">
        <PartyFieldsSettingsClient
          initialCountryCode={DEFAULT_COUNTRY}
          initialOverrides={initialOverrides}
          initialCustomFields={initialCustomFields}
        />
      </TreePageSection>
    </TreePageMain>
  );
}
