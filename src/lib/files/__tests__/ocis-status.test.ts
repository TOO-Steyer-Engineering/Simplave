/**
 * Die Statuszeile der Dateiablage: erreichbar oder nicht, plus Antwortzeit.
 *
 * Der Browser bekommt weder Token noch Adresse -- das ist Sicherheitsauflage 1
 * fuer diese Pruefung, nicht nur fuer `/api/files/*`. Geprueft wird deshalb am
 * Ergebnisobjekt, nicht nur am Glueckspfad.
 */
import { describe, expect, it, vi } from "vitest";

import {
  buildOcisStatusResult,
  probeOcisMe,
} from "../ocis-status";

const BASE = "http://easyerp-ocis:9200";
const TOKEN = "service-token-geheim";

function jsonResponse(status: number, body: unknown = { id: "me" }): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("probeOcisMe", () => {
  it("ruft GET /graph/v1.0/me mit dem Verwaltungs-Token auf", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200));
    const result = await probeOcisMe(BASE, TOKEN, { fetch: fetchImpl, now: () => 1000 });

    expect(result.reachable).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      `${BASE}/graph/v1.0/me`,
      expect.objectContaining({
        method: "GET",
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: "application/json",
        },
      }),
    );
  });

  it("misst die Latenz um den HTTP-Aufruf", async () => {
    let t = 40;
    const fetchImpl = vi.fn(async () => {
      t = 95;
      return jsonResponse(200);
    });
    const result = await probeOcisMe(BASE, TOKEN, {
      fetch: fetchImpl,
      now: () => t,
    });
    expect(result.latencyMs).toBe(55);
  });

  it("ist nicht erreichbar, wenn die Konfiguration fehlt", async () => {
    const fetchImpl = vi.fn();
    expect(await probeOcisMe("", TOKEN, { fetch: fetchImpl })).toEqual({
      reachable: false,
      latencyMs: null,
    });
    expect(await probeOcisMe(BASE, "", { fetch: fetchImpl })).toEqual({
      reachable: false,
      latencyMs: null,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("ist nicht erreichbar, wenn der Aufruf scheitert", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error(`fetch failed ${TOKEN} ${BASE}`);
    });
    expect(await probeOcisMe(BASE, TOKEN, { fetch: fetchImpl })).toEqual({
      reachable: false,
      latencyMs: null,
    });
  });

  it("ist nicht erreichbar bei einem Fehlerstatus", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(502, { error: "down" }));
    expect(await probeOcisMe(`${BASE}/`, TOKEN, { fetch: fetchImpl })).toEqual({
      reachable: false,
      latencyMs: null,
    });
    expect(fetchImpl).toHaveBeenCalledWith(`${BASE}/graph/v1.0/me`, expect.anything());
  });
});

describe("buildOcisStatusResult", () => {
  it("liefert erreichbar samt Latenz und keine Zeiger an den Browser", () => {
    const result = buildOcisStatusResult({
      reachable: true,
      latencyMs: 17,
      checkedAt: "2026-08-21T12:00:00.000Z",
    });
    expect(result.level).toBe("ok");
    expect(result.reachable).toBe(true);
    expect(result.latencyMs).toBe(17);
    expect(result).not.toHaveProperty("token");
    expect(result).not.toHaveProperty("serviceToken");
    expect(result).not.toHaveProperty("base");
    expect(result).not.toHaveProperty("baseUrl");
    expect(result).not.toHaveProperty("url");
    expect(result).not.toHaveProperty("webDavUrl");
    expect(JSON.stringify(result)).not.toContain(TOKEN);
    expect(JSON.stringify(result)).not.toContain("easyerp-ocis");
    expect(JSON.stringify(result)).not.toContain("9200");
  });

  it("liefert nicht erreichbar ohne Latenz, Token oder URL", () => {
    const result = buildOcisStatusResult({
      reachable: false,
      latencyMs: 12,
      checkedAt: "2026-08-21T12:00:00.000Z",
    });
    expect(result.level).toBe("error");
    expect(result.reachable).toBe(false);
    expect(result.latencyMs).toBeNull();
    expect(JSON.stringify(result)).not.toContain("/graph/");
  });
});
