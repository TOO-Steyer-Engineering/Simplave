import { describe, expect, it } from "vitest";
import { mailHtmlHasRemoteImages, stripRemoteMailImages } from "../remote-images";

describe("remote mail images", () => {
  it("detects https images and leaves cid alone", () => {
    expect(mailHtmlHasRemoteImages('<img src="https://cdn.example/a.png">')).toBe(true);
    expect(mailHtmlHasRemoteImages('<img src="cid:inline-1">')).toBe(false);
  });

  it("strips remote src attributes", () => {
    const out = stripRemoteMailImages('<p><img src="https://cdn.example/a.png" alt="x"></p>');
    expect(out).toContain('data-remote-blocked="1"');
    expect(out).not.toContain("https://cdn.example");
  });
});
