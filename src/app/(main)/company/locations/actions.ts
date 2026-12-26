"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { getTenantContext } from "@/lib/getTenantContext";
import { getServerTranslator } from "@/i18n/server";
import { isHqLocationType } from "@/lib/company/location-hq-guards";
import { validatePostalCode } from "@/lib/validation/postal";
import { Routes } from "@/lib/routes";

function revalidateLocationPaths() {
  revalidatePath(Routes.company.locations);
  revalidatePath(Routes.settings.company.locations);
}

export async function createLocation(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const country = String(formData.get("country") ?? "DE").trim();
  const postalCode = String(formData.get("postal_code") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const street = String(formData.get("street") ?? "").trim();
  const houseNo = String(formData.get("house_no") ?? "").trim();
  const legalEntityId = String(formData.get("legal_entity_id") ?? "").trim() || null;
  const locationType = String(formData.get("type") ?? "branch").trim() || "branch";

  if (!name) return;

  if (isHqLocationType(locationType)) {
    const { t: tr } = await getServerTranslator();
    throw new Error(tr("company.addressesAndLocations.cannotCreateHqHere"));
  }

  if (postalCode) {
    const result = validatePostalCode(country, postalCode);
    if (!result.ok) {
      const { t: tr } = await getServerTranslator();
      throw new Error(tr("validation.postal.invalid"));
    }
  }

  const { profile: p } = await getTenantContext();
  const sb = await createClient();
  let resolvedLegalEntityId = legalEntityId;
  if (!resolvedLegalEntityId) {
    const { data: leList } = await sb.from("hr_core_legal_entities").select("id").eq("tenant_id", p.tenant_id);
    if (leList?.length === 1) resolvedLegalEntityId = leList[0].id;
  }
  const payload = {
    tenant_id: p.tenant_id,
    name,
    code: code || null,
    country: country || "DE",
    postal_code: postalCode || null,
    city: city || null,
    street: street || null,
    house_no: houseNo || null,
    legal_entity_id: resolvedLegalEntityId,
    type: locationType,
  };
  const { error: err } = await sb.from("locations").insert(payload);
  if (err) throw new Error(err.message);
  revalidateLocationPaths();
}

export async function updateLocation(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim();
  const country = String(formData.get("country") ?? "DE").trim();
  const postalCode = String(formData.get("postal_code") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim();
  const street = String(formData.get("street") ?? "").trim();
  const houseNo = String(formData.get("house_no") ?? "").trim();
  const legalEntityId = String(formData.get("legal_entity_id") ?? "").trim() || null;
  const locationType = String(formData.get("type") ?? "branch").trim() || "branch";

  if (!id || !name) return;

  if (postalCode) {
    const result = validatePostalCode(country, postalCode);
    if (!result.ok) {
      const { t: tr } = await getServerTranslator();
      throw new Error(tr("validation.postal.invalid"));
    }
  }

  const { profile: p } = await getTenantContext();
  const sb = await createClient();

  const { data: existingRow } = await sb
    .from("locations")
    .select("type")
    .eq("id", id)
    .eq("tenant_id", p.tenant_id)
    .maybeSingle();

  if (isHqLocationType((existingRow as { type: string } | null)?.type) || isHqLocationType(locationType)) {
    const { t: tr } = await getServerTranslator();
    throw new Error(tr("company.addressesAndLocations.hqEditOnlyInProfile"));
  }

  const payload = {
    name,
    type: locationType,
    code: code || null,
    country: country || "DE",
    postal_code: postalCode || null,
    city: city || null,
    street: street || null,
    house_no: houseNo || null,
    legal_entity_id: legalEntityId,
  };
  const { error: err } = await sb.from("locations").update(payload).eq("id", id).eq("tenant_id", p.tenant_id);
  if (err) throw new Error(err.message);
  revalidateLocationPaths();
}

export async function deleteLocation(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  const locType = String(formData.get("_type") ?? "").trim();
  if (!id) return;
  if (locType === "hq") return;
  const { profile: p } = await getTenantContext();
  const sb = await createClient();
  const { error: err } = await sb.from("locations").delete().eq("id", id).eq("tenant_id", p.tenant_id);
  if (err) throw new Error(err.message);
  revalidateLocationPaths();
}
