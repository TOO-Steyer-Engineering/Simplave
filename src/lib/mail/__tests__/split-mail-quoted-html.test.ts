import { describe, expect, it } from "vitest";
import { splitMailQuotedHtml } from "../split-mail-quoted-html";

describe("splitMailQuotedHtml", () => {
  it("trennt an #divRplyFwdMsg", () => {
    const html =
      '<div>Hallo</div><div id="divRplyFwdMsg"><p>Von: Ada<br>Gesendet: Montag</p><p>Alt</p></div>';
    const split = splitMailQuotedHtml(html);
    expect(split.currentHtml).toContain("Hallo");
    expect(split.currentHtml).not.toContain("divRplyFwdMsg");
    expect(split.quotedHtml).toContain("Alt");
    expect(split.quotedMeta.from).toMatch(/Ada/i);
  });

  it("trennt an der ersten blockquote", () => {
    const split = splitMailQuotedHtml("<p>Neu</p><blockquote>Alt</blockquote>");
    expect(split.currentHtml).toContain("Neu");
    expect(split.quotedHtml).toContain("Alt");
  });

  it("trennt an hr plus From/Von", () => {
    const split = splitMailQuotedHtml("<p>Neu</p><hr><p>From: Bob<br>Sent: Tuesday</p><p>Alt</p>");
    expect(split.quotedHtml).toContain("Alt");
    expect(split.quotedMeta.from).toMatch(/Bob/i);
  });

  it("ohne Marker alles als current", () => {
    const split = splitMailQuotedHtml("<p>Nur ich</p>");
    expect(split.currentHtml).toContain("Nur ich");
    expect(split.quotedHtml).toBeNull();
  });
});
