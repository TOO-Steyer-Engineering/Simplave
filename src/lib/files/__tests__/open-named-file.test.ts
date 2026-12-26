/** @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import { triggerNativeFileDownload } from "../open-named-file";

describe("triggerNativeFileDownload", () => {
  it("klickt ein unsichtbares Download-a, ohne die Seite zu navigieren", () => {
    const clicks: string[] = [];
    const original = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      clicks.push(this.getAttribute("href") ?? "");
    };
    try {
      triggerNativeFileDownload("/api/documents/attachments/att-1/file");
      expect(clicks).toEqual(["/api/documents/attachments/att-1/file"]);
      expect(document.querySelector("a")).toBeNull();
    } finally {
      HTMLAnchorElement.prototype.click = original;
    }
  });
});
