/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CreatableCategoryCombobox } from "@/components/ui/creatable-category-combobox";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("CreatableCategoryCombobox", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("öffnet die Optionsliste außerhalb der umgebenden Karte", () => {
    globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
    render(
      <I18nProvider locale="de" messages={de}>
        <div data-testid="category-card" className="ui-section p-5">
          <CreatableCategoryCombobox
            value=""
            onChange={() => {}}
            options={[
              { id: "a", label: "IT", code: "IT" },
              { id: "b", label: "Werkzeug", code: "WZ" },
            ]}
          />
        </div>
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("combobox"));
    const popup = document.querySelector("[data-slot=popover-content]");
    expect(popup).toBeTruthy();
    expect(screen.getByTestId("category-card").contains(popup)).toBe(false);
  });
});
