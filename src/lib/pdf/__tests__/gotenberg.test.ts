import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { gotenbergFields, gotenbergUrl } from "@/lib/pdf/gotenberg.server";

describe("Gotenberg", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("A4 mit Rändern in Pixeln und Hintergründen", () => {
    const fields = gotenbergFields({ html: "", margin: { top: 76, right: 50, bottom: 120, left: 50 }, title: "Angebot AN-1" });
    expect(fields).toMatchObject({
      paperWidth: "210mm",
      paperHeight: "297mm",
      marginTop: "76px",
      marginBottom: "120px",
      printBackground: "true",
    });
    expect(JSON.parse(fields.metadata)).toEqual({ Title: "Angebot AN-1", Creator: "Simplave" });
  });

  it("Adresse aus GOTENBERG_URL, abschaltbar", () => {
    expect(gotenbergUrl()).toBe("http://127.0.0.1:3010");
    vi.stubEnv("GOTENBERG_URL", "http://gotenberg:3000/");
    expect(gotenbergUrl()).toBe("http://gotenberg:3000");
    vi.stubEnv("GOTENBERG_URL", "off");
    expect(gotenbergUrl()).toBeNull();
  });
});
