import { describe, expect, it } from "vitest";

import {
  byteaHexToBytes,
  bytesToByteaHex,
  resolvePasskeyRelyingParty,
  suggestPasskeyName,
} from "../passkeys";

describe("resolvePasskeyRelyingParty", () => {
  it("nimmt den Hostnamen ohne Port als RP-ID", () => {
    expect(resolvePasskeyRelyingParty({ host: "erp.firma.de", proto: "https" })).toEqual({
      rpID: "erp.firma.de",
      origin: "https://erp.firma.de",
    });
    expect(resolvePasskeyRelyingParty({ host: "localhost:3000", proto: "http" })).toEqual({
      rpID: "localhost",
      origin: "http://localhost:3000",
    });
  });

  it("lehnt IP-Adressen ab, weil WebAuthn sie nicht als RP-ID erlaubt", () => {
    expect(resolvePasskeyRelyingParty({ host: "127.0.0.1:3000", proto: "http" })).toBeNull();
    expect(resolvePasskeyRelyingParty({ host: "[::1]:3000", proto: "http" })).toBeNull();
    expect(resolvePasskeyRelyingParty({ host: "", proto: "https" })).toBeNull();
  });

  it("verwendet eine passende übergeordnete Domain aus der Konfiguration", () => {
    expect(
      resolvePasskeyRelyingParty({ host: "app.firma.de", proto: "https", rpIdOverride: "firma.de" }),
    ).toEqual({ rpID: "firma.de", origin: "https://app.firma.de" });
    expect(
      resolvePasskeyRelyingParty({ host: "app.andere.de", proto: "https", rpIdOverride: "firma.de" }),
    ).toBeNull();
  });

  it("nimmt bei mehreren weitergeleiteten Hosts den ersten", () => {
    expect(
      resolvePasskeyRelyingParty({ host: "erp.firma.de, intern:3000", proto: "https, http" }),
    ).toEqual({ rpID: "erp.firma.de", origin: "https://erp.firma.de" });
  });
});

describe("bytea-Kodierung", () => {
  it("überträgt Schlüssel verlustfrei hin und zurück", () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 254, 255]);
    const hex = bytesToByteaHex(bytes);
    expect(hex).toBe("\\x00017f80feff");
    expect(Array.from(byteaHexToBytes(hex))).toEqual(Array.from(bytes));
  });
});

describe("suggestPasskeyName", () => {
  it("erkennt gängige Geräte", () => {
    expect(suggestPasskeyName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iPhone");
    expect(suggestPasskeyName("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("Mac");
    expect(suggestPasskeyName("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Windows");
    expect(suggestPasskeyName(null)).toBe("Passkey");
  });
});
