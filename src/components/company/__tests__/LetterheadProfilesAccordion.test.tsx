/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { LetterheadProfilesAccordion } from "../LetterheadProfilesAccordion";

vi.mock("@uiw/react-codemirror", () => ({
  default: ({
    value,
    onChange,
    "aria-label": ariaLabel,
  }: {
    value: string;
    onChange: (value: string) => void;
    "aria-label"?: string;
  }) => (
    <textarea
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

vi.mock("@/app/(main)/company/branding/actions", () => ({
  uploadBrandingEmbed: vi.fn(async () => ({ ok: true, url: "/api/branding/media/x" })),
}));

vi.mock("@/app/(main)/company/branding/letterhead-profile-actions", () => ({
  getLetterheadProfilePreviewUrl: vi.fn(async () => null),
  saveLetterheadProfileHtml: vi.fn(async () => ({ ok: true })),
  uploadLetterheadProfile: vi.fn(async () => ({ ok: true })),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/components/save-state", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/save-state")>();
  return {
    ...actual,
    useSaveFeedback: () => ({
      showPersistSuccess: vi.fn(),
      showPersistError: vi.fn(),
      dismiss: vi.fn(),
    }),
  };
});

const documentTypes = [
  {
    id: "doc-credit",
    code: "credit_note",
    name_i18n: { de: "Gutschrift" },
    category_code: "finance",
  },
];

function renderAccordion(overrides?: Partial<ComponentProps<typeof LetterheadProfilesAccordion>>) {
  return render(
    <I18nProvider locale="de" messages={de}>
      <LetterheadProfilesAccordion
        format="html"
        documentTypes={documentTypes}
        profiles={[]}
        htmlTemplate="<html><body>Fallback</body></html>"
        onHtmlTemplateChange={vi.fn()}
        {...overrides}
      />
    </I18nProvider>,
  );
}

describe("LetterheadProfilesAccordion", () => {
  it("öffnet nur ein Accordion-Panel gleichzeitig", () => {
    renderAccordion();

    expect(screen.getByDisplayValue("<html><body>Fallback</body></html>")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Gutschrift/ }));
    expect(screen.queryByDisplayValue("<html><body>Fallback</body></html>")).toBeNull();
    expect(screen.getByRole("button", { name: de.company.branding.letterhead.saveHtml })).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: /Standard \(Fallback/ })[0]);
    expect(screen.getByDisplayValue("<html><body>Fallback</body></html>")).toBeTruthy();
    expect(screen.queryByRole("button", { name: de.company.branding.letterhead.saveHtml })).toBeNull();
  });
});
