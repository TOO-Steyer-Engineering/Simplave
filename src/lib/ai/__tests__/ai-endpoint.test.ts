import { describe, expect, it } from "vitest";

import { aiEndpointMode, normalizeAiEndpointInput } from "@/lib/ai/ai-endpoint";
import { OLLAMA_MANAGED_CONFIG_URL } from "@/lib/ai/resolve-ollama-base-url";

describe("normalizeAiEndpointInput", () => {
  it("behandelt leere Eingabe als verwalteten Container", () => {
    expect(normalizeAiEndpointInput("")).toEqual({
      ok: true,
      value: OLLAMA_MANAGED_CONFIG_URL,
      mode: "managed",
    });
    expect(normalizeAiEndpointInput("   ")).toEqual({
      ok: true,
      value: OLLAMA_MANAGED_CONFIG_URL,
      mode: "managed",
    });
  });

  it("normalisiert Standard-Endpunkte auf den verwalteten Wert", () => {
    for (const input of [
      OLLAMA_MANAGED_CONFIG_URL,
      "http://ai:11434",
      "http://127.0.0.1:11434",
      "http://localhost:11434/",
    ]) {
      expect(normalizeAiEndpointInput(input)).toEqual({
        ok: true,
        value: OLLAMA_MANAGED_CONFIG_URL,
        mode: "managed",
      });
    }
  });

  it("akzeptiert einen KI-Knoten im LAN", () => {
    expect(normalizeAiEndpointInput("http://192.168.1.50:11434")).toEqual({
      ok: true,
      value: "http://192.168.1.50:11434",
      mode: "custom",
    });
    expect(normalizeAiEndpointInput("http://10.0.0.5:11434/")).toEqual({
      ok: true,
      value: "http://10.0.0.5:11434",
      mode: "custom",
    });
    expect(normalizeAiEndpointInput("http://ki-knoten.local:11434")).toEqual({
      ok: true,
      value: "http://ki-knoten.local:11434",
      mode: "custom",
    });
  });

  it("lehnt Adressen ausserhalb des internen Netzes ab", () => {
    expect(normalizeAiEndpointInput("https://api.openai.com/v1")).toEqual({
      ok: false,
      reason: "external_host",
    });
    // Aufloesbar im Firmennetz, aber vom Egress-Guard nicht erlaubt.
    expect(normalizeAiEndpointInput("http://ki-knoten.firma.de:11434")).toEqual({
      ok: false,
      reason: "external_host",
    });
  });

  it("lehnt unvollstaendige Eingaben und fremde Protokolle ab", () => {
    expect(normalizeAiEndpointInput("192.168.1.50:11434")).toEqual({
      ok: false,
      reason: "invalid_url",
    });
    expect(normalizeAiEndpointInput("ftp://192.168.1.50")).toEqual({
      ok: false,
      reason: "unsupported_protocol",
    });
  });
});

describe("aiEndpointMode", () => {
  it("leitet die Betriebsart aus dem gespeicherten Wert ab", () => {
    expect(aiEndpointMode(null)).toBe("managed");
    expect(aiEndpointMode(OLLAMA_MANAGED_CONFIG_URL)).toBe("managed");
    expect(aiEndpointMode("http://192.168.1.50:11434")).toBe("custom");
  });
});
