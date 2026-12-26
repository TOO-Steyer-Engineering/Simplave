/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { AtlasSignatureFooterPicker } from "../AtlasSignatureFooterPicker";

describe("AtlasSignatureFooterPicker", () => {
  it("zeigt drei Disclaimer und wählt per Klick", () => {
    const onPick = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <AtlasSignatureFooterPicker
          placeholders={{
            "company.name": "Example Company",
            "company.legalForm": "TOO",
            "company.country": "KZ",
            "company.businessId": "000000000000",
          }}
          selectedId={null}
          onPick={onPick}
        />
      </I18nProvider>,
    );
    expect(screen.getByText(de.settings.mailSignature.atlasFooterTitle)).toBeTruthy();
    expect(screen.getByRole("button", { name: de.settings.mailSignature.atlasRegenerate })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Beides/i }));
    expect(onPick).toHaveBeenCalledWith(
      "both",
      expect.stringContaining("erp-signature-footer"),
    );
    expect(onPick.mock.calls[0]?.[1]).toContain("000000000000");
  });
});
