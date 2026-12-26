import { describe, expect, it } from "vitest";
import { FILE_SUGGEST_JSON_SCHEMA, fileSuggestPrompt, summarizePrompt, translateHtmlPrompt, translateSegmentsPrompt } from "../prompts";

describe("translateHtmlPrompt", () => {
  it("fordert HTML-Geruest und Zielsprache", () => {
    const p = translateHtmlPrompt("Deutsch", "<p>Hello</p>");
    expect(p).toMatch(/Hello/);
    expect(p).toMatch(/Deutsch/);
    expect(p).toMatch(/Textknoten|tags/i);
  });
});

describe("translateSegmentsPrompt", () => {
  it("gibt die Abschnitte als JSON, nicht als nummerierte Liste", () => {
    const p = translateSegmentsPrompt("Deutsch", ["Hello", "World"]);
    expect(p).toMatch(/Deutsch/);
    expect(p).toMatch(/"Hello"/);
    expect(p).toMatch(/"World"/);
    expect(p).toMatch(/"t"/);
    expect(p).not.toMatch(/1\. Hello/);
  });
});

describe("summarizePrompt", () => {
  it("legt Betreff und Text in den User-Prompt, nicht in 8k JSON", () => {
    const p = summarizePrompt({
      subject: "Invoice 12",
      from: "ada@x.test",
      body: "Please pay by Friday.",
    });
    expect(p).toMatch(/Invoice 12/);
    expect(p).toMatch(/ada@x.test/);
    expect(p).toMatch(/Please pay by Friday/);
    expect(p).toMatch(/zusammen|summary|Stichpunkte/i);
    expect(p).not.toMatch(/GESCHAEFTSKONTEXT/);
  });
});

describe("FILE_SUGGEST_JSON_SCHEMA", () => {
  it("hat die Pflichtfelder", () => {
    expect(FILE_SUGGEST_JSON_SCHEMA.required).toEqual(
      expect.arrayContaining(["folderId", "tagNames", "entityLinks", "confidence", "reason"]),
    );
  });
});
