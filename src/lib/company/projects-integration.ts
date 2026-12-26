/**
 * D8: Projects integration layer for Company defaults.
 * Project cover pages, PDF reports, and document outputs must use getCompanyDefaults.
 * Generic CSV exports remain data-only and must NOT inject company presentation data.
 */

import { getCompanyDefaults, type CompanyDefaultsResult } from "./defaults";

/**
 * Returns company defaults for project document/report outputs.
 * Use for: cover pages, PDF reports, metadata outputs that display company identity.
 * Do NOT use for: generic CSV/data exports (keep those data-only).
 */
export async function getCompanyDefaultsForProjects(
  tenantId: string
): Promise<CompanyDefaultsResult> {
  return getCompanyDefaults(tenantId);
}
