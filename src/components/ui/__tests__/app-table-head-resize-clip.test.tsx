/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppTableHead } from "@/components/ui/app-table";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

describe("AppTableHead resize wrapper", () => {
  it("schneidet den Kopfinhalt nicht mit truncate ab", () => {
    const { container } = render(
      <I18nProvider locale="de" messages={de}>
        <table>
          <thead>
            <tr>
              <AppTableHead onResizeStart={() => undefined}>
                <input type="checkbox" aria-label="Alle" />
              </AppTableHead>
            </tr>
          </thead>
        </table>
      </I18nProvider>,
    );

    const wrap = container.querySelector("th > div");
    expect(wrap).not.toBeNull();
    expect(wrap?.className).not.toMatch(/\btruncate\b/);
    expect(wrap?.className).toMatch(/\boverflow-visible\b/);
  });
});
