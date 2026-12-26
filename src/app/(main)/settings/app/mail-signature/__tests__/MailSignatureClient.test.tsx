/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { MailSignatureClient } from "../MailSignatureClient";
import type { PersonalSignature } from "../actions";

vi.mock("@tiptap/react", () => ({
  useEditor: () => ({
    commands: { setContent: vi.fn() },
    getHTML: () => "",
  }),
  EditorContent: () => <div data-testid="personal-editor" />,
}));

vi.mock("@tiptap/starter-kit", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-link", () => ({ default: { configure: () => ({}) } }));
vi.mock("@tiptap/extension-image", () => ({ default: {} }));
vi.mock("@tiptap/extension-table", () => ({ TableKit: { configure: () => ({}) } }));

const initial: PersonalSignature = {
  personalBlockHtml: "",
  jobTitle: "",
  department: "",
  phone: "",
  mobile: "",
  hrDefaults: { jobTitle: "", department: "", phone: "" },
  previewHtml: "<p>Max Mustermann</p>",
  previewText: "Max Mustermann",
  placeholders: { "user.name": "Max Mustermann" },
  templateHtml: "<p>{{user.name}}</p>",
};

function renderClient(hidePreview?: boolean) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <MailSignatureClient initial={initial} hidePreview={hidePreview} />
    </I18nProvider>,
  );
}

describe("MailSignatureClient", () => {
  it("blendet die eigene Vorschau aus, wenn die Vorlagenkarte sie bereits zeigt", () => {
    renderClient(true);
    expect(screen.queryByText(de.settings.mailSignature.preview)).toBeNull();
  });

  it("behaelt die Vorschau, wenn keine Vorlagenkarte sichtbar ist", () => {
    renderClient(false);
    expect(screen.getByText(de.settings.mailSignature.preview)).toBeTruthy();
  });
});
