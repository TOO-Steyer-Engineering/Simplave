import "server-only";

import { createServiceRoleClient } from "@/lib/database/server";
import {
  BRANDING_BUCKET,
  isAllowedBrandingLogoObject,
  isAllowedBrandingMediaObject,
  isBrandingUuid,
  resolveBrandingContentType,
} from "@/lib/company/branding-public-media";

export type BrandingPublicObject = {
  body: Blob;
  contentType: string;
  allowSvg: boolean;
};

type FileRow = {
  id: string;
  tenant_id: string;
  storage_path: string;
  mime_type: string | null;
};

async function downloadBrandingFile(storagePath: string): Promise<Blob | null> {
  const storage = await createServiceRoleClient();
  const { data, error } = await storage.storage.from(BRANDING_BUCKET).download(storagePath);
  if (error || !data) return null;
  return data;
}

export async function loadPublicBrandingLogo(tenantId: string): Promise<BrandingPublicObject | null> {
  if (!isBrandingUuid(tenantId)) return null;
  const service = await createServiceRoleClient();
  const { data: branding } = await service
    .schema("core")
    .from("company_branding")
    .select("logo_file_id")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const logoFileId = (branding as { logo_file_id: string | null } | null)?.logo_file_id;
  if (!logoFileId) return null;

  const { data: file } = await service
    .schema("core")
    .from("files")
    .select("id, tenant_id, storage_path, mime_type")
    .eq("id", logoFileId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const row = file as FileRow | null;
  if (!row?.storage_path) return null;
  if (
    !isAllowedBrandingLogoObject({
      bucket: BRANDING_BUCKET,
      storagePath: row.storage_path,
      tenantId,
      fileId: row.id,
      logoFileId,
    })
  ) {
    return null;
  }

  const body = await downloadBrandingFile(row.storage_path);
  if (!body) return null;
  return {
    body,
    contentType: resolveBrandingContentType(row.mime_type, true),
    allowSvg: true,
  };
}

export async function loadPublicBrandingMedia(fileId: string): Promise<BrandingPublicObject | null> {
  if (!isBrandingUuid(fileId)) return null;
  const service = await createServiceRoleClient();
  const { data: file } = await service
    .schema("core")
    .from("files")
    .select("id, tenant_id, storage_path, mime_type")
    .eq("id", fileId)
    .maybeSingle();
  const row = file as FileRow | null;
  if (!row?.storage_path || !isBrandingUuid(row.tenant_id)) return null;
  if (
    !isAllowedBrandingMediaObject({
      bucket: BRANDING_BUCKET,
      storagePath: row.storage_path,
      tenantId: row.tenant_id,
      fileId: row.id,
    })
  ) {
    return null;
  }

  const body = await downloadBrandingFile(row.storage_path);
  if (!body) return null;
  return {
    body,
    contentType: resolveBrandingContentType(row.mime_type, false),
    allowSvg: false,
  };
}
