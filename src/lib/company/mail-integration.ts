/**
 * D8: Mail integration layer for Company defaults.
 * Mail signature/footer must use getCompanyDefaults.
 * Bank data must NOT be included in signatures by default.
 */

import { getCompanyDefaults, type CompanyDefaultsResult } from "./defaults";

/**
 * Returns company defaults for mail signature/footer use.
 * Use identity, hq, legalEntity, branding. Do NOT use bank for signatures.
 */
export async function getCompanyDefaultsForMail(
  tenantId: string
): Promise<CompanyDefaultsResult> {
  return getCompanyDefaults(tenantId);
}
