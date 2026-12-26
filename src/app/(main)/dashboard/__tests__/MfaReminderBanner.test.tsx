/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/lib/database/browser", () => ({
  createClient: () => ({
    rpc: async () => ({
      data: [{ enrolled: false, deadline: "2099-01-01", grace_expired: false }],
      error: null,
    }),
  }),
}));

describe("MfaReminderBanner", () => {
  it("liegt auf Mobile nicht fixed über dem Inhalt", async () => {
    const { MfaReminderBanner } = await import("../MfaReminderBanner");
    const { container } = render(
      <I18nProvider locale="de" messages={de}>
        <MfaReminderBanner />
      </I18nProvider>,
    );
    await screen.findByText(/Zwei-Faktor|Two-factor|verpflichtend/i);
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.className).not.toContain("fixed");
    expect(screen.getByRole("button", { name: /close|schließen/i }).className).toMatch(/h-\[32px\]/);
    const setupLink = screen.getByRole("link");
    expect(setupLink.className).not.toMatch(/h-\[44px\]/);
    expect(setupLink.className).toContain("line-clamp-2");
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });
});
