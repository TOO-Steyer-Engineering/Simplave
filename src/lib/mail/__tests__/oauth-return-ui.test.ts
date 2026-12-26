import { describe, expect, it } from "vitest";

import {
  formatMailOAuthReturnError,
  isMailOAuthReconfigureError,
} from "@/lib/mail/oauth-return-ui";

describe("oauth-return-ui", () => {
  const t = (key: string) => key;

  it("mappt microsoft_tenant_mismatch auf i18n-Key", () => {
    expect(formatMailOAuthReturnError("microsoft_tenant_mismatch", t)).toBe(
      "mail.settings.oauthErrorTenantMismatch",
    );
  });

  it("mappt mail_service_unavailable", () => {
    expect(formatMailOAuthReturnError("mail_service_unavailable", t)).toBe(
      "mail.settings.oauthErrorMailServiceUnavailable",
    );
  });
});
