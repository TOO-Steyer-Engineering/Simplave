/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import { sanitizeImportDocDialog } from "@/lib/notes/blocksuite-ui-i18n";

function mountImportMarkup(): HTMLElement {
  const root = document.createElement("div");
  root.className = "container";
  root.innerHTML = `
    <header><div>Import</div></header>
    <div>
      AFFiNE will gradually support more file formats for import.
      <a href="https://community.affine.pro/c/feature-requests/import-export">Provide feedback.</a>
    </div>
    <div class="button-container">
      <icon-button text="Markdown"></icon-button>
      <icon-button text="HTML"></icon-button>
    </div>
    <div class="button-container">
      <icon-button text="Notion">
        <div slot="suffix">
          <a href="https://affine.pro/blog/import-your-data-from-notion-into-affine">Help</a>
        </div>
      </icon-button>
      <icon-button text="Coming soon..."></icon-button>
    </div>
  `;
  document.body.append(root);
  return root;
}

describe("sanitizeImportDocDialog", () => {
  it("lässt HTML und Markdown stehen und entfernt Notion, Coming soon und AFFiNE-Werbung", () => {
    const root = mountImportMarkup();

    sanitizeImportDocDialog(root);

    const markdown = root.querySelector('icon-button[text="Markdown"]') as HTMLElement;
    const html = root.querySelector('icon-button[text="HTML"]') as HTMLElement;
    const notion = root.querySelector('icon-button[text="Notion"]') as HTMLElement;
    const comingSoon = root.querySelector('icon-button[text="Coming soon..."]') as HTMLElement;
    const promo = [...root.querySelectorAll("div")].find(
      (el) =>
        (el.textContent ?? "").trim().startsWith("AFFiNE will") &&
        !el.classList.contains("container"),
    );

    expect(markdown.hidden).toBe(false);
    expect(html.hidden).toBe(false);
    expect(notion.hidden).toBe(true);
    expect(comingSoon.hidden).toBe(true);
    expect(promo?.hidden).toBe(true);
    expect((comingSoon.parentElement as HTMLElement).hidden).toBe(true);
  });
});
