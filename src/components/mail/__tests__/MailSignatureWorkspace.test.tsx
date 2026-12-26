/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MailSignatureWorkspace } from "../MailSignatureWorkspace";

describe("MailSignatureWorkspace", () => {
  it("zeigt Signatur-Editor und Postfaecher", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <MailSignatureWorkspace items={[]} editor={<p>editor-slot</p>} />
      </I18nProvider>,
    );
    expect(screen.getByRole("tab", { name: de.settings.mailSignature.tabEditor })).toBeTruthy();
    expect(screen.getByRole("tab", { name: de.settings.mailSignature.tabMailboxes })).toBeTruthy();
    expect(screen.getByText("editor-slot")).toBeTruthy();
  });
});
