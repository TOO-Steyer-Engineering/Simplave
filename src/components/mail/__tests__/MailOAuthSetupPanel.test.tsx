/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "de",
  }),
}));

import { MailOAuthSetupPanel } from "../MailOAuthSetupPanel";

describe("MailOAuthSetupPanel portal link", () => {
  it("uses the canonical ui-link class instead of text-primary", () => {
    render(
      <MailOAuthSetupPanel
        provider="google"
        optionId="google_gmail"
        redirectUri="https://example.test/oauth/callback"
        onBack={() => undefined}
      />,
    );

    const link = screen.getByRole("link", { name: /mail.settings.oauthSetupPortalLink/i });
    expect(link.getAttribute("href")).toBe("https://console.cloud.google.com/apis/credentials");
    expect(link.className).toContain("ui-link");
    expect(link.className).not.toContain("text-primary");
  });
});
