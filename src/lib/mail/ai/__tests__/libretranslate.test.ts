import { afterEach, describe, expect, it, vi } from "vitest";
import { MailAiUnavailableError } from "../llm-call";
import {
  LIBRETRANSLATE_SEG_DELIM,
  resolveLibreTranslateBaseUrl,
  splitJoinedTranslation,
  translateSegmentsWithLibreTranslate,
} from "../libretranslate";

describe("resolveLibreTranslateBaseUrl", () => {
  it("nimmt Loopback wenn die App auf dem Host laeuft", () => {
    const url = resolveLibreTranslateBaseUrl("managed://libretranslate");
    expect(url).toMatch(/127\.0\.0\.1:5000|easyerp-translate:5000/);
  });
});

describe("splitJoinedTranslation", () => {
  it("teilt am Joiner", () => {
    const joined = ["Hallo", "Welt"].join(LIBRETRANSLATE_SEG_DELIM);
    expect(splitJoinedTranslation(joined, 2)).toEqual(["Hallo", "Welt"]);
  });
});

describe("translateSegmentsWithLibreTranslate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("schickt alle Segmente in einem Text und mappt 1:1 zurueck", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/detect")) {
        return new Response(JSON.stringify([{ language: "en", confidence: 0.9 }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      const body = JSON.parse(String(init?.body));
      expect(typeof body.q).toBe("string");
      expect(body.q).toContain(LIBRETRANSLATE_SEG_DELIM);
      expect(body.source).toBe("en");
      expect(body.target).toBe("de");
      expect(body.format).toBe("text");
      const joined = ["Hallo", "hier klicken"].join(LIBRETRANSLATE_SEG_DELIM);
      return new Response(JSON.stringify({ translatedText: joined }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    const out = await translateSegmentsWithLibreTranslate({
      texts: ["Hello", "click here"],
      targetLang: "de",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(out).toEqual(["Hallo", "hier klicken"]);
    expect(fetchImpl.mock.calls.some((call) => String(call[0]).endsWith("/translate"))).toBe(true);
  });

  it("ueberspringt LibreTranslate wenn die Quelle schon die Zielsprache ist", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/detect")) {
        return new Response(JSON.stringify([{ language: "de", confidence: 0.95 }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new Error("translate should not be called");
    });
    const texts = ["Guten Tag", "hier klicken"];
    const out = await translateSegmentsWithLibreTranslate({
      texts,
      targetLang: "de",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(out).toEqual(texts);
    expect(fetchImpl.mock.calls.some((call) => String(call[0]).endsWith("/translate"))).toBe(false);
  });

  it("faellt auf q-Array zurueck wenn der Joiner in der Antwort fehlt", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/detect")) {
        return new Response(JSON.stringify([{ language: "en", confidence: 0.9 }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/translate")) {
        const callCount = fetchImpl.mock.calls.filter((call) => String(call[0]).endsWith("/translate")).length;
        if (callCount === 1) {
          return new Response(JSON.stringify({ translatedText: "Hallo hier klicken" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ translatedText: ["Hallo", "hier klicken"] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      throw new Error(`unexpected ${url}`);
    });
    const out = await translateSegmentsWithLibreTranslate({
      texts: ["Hello", "click here"],
      targetLang: "de",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(out).toEqual(["Hallo", "hier klicken"]);
    const secondTranslate = fetchImpl.mock.calls.find((call) => {
      const [url, init] = call as unknown as [string, RequestInit | undefined];
      if (!String(url).endsWith("/translate")) return false;
      const body = JSON.parse(String(init?.body));
      return Array.isArray(body.q);
    });
    expect(secondTranslate).toBeTruthy();
  });

  it("wirft bei Timeout MailAiUnavailableError Translate timeout", async () => {
    const fetchImpl = vi.fn(async () => {
      const err = new Error("aborted");
      err.name = "TimeoutError";
      throw err;
    });
    await expect(
      translateSegmentsWithLibreTranslate({
        texts: ["Hello"],
        targetLang: "de",
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({
      name: MailAiUnavailableError.name,
      message: "Translate timeout",
    });
  });

  it("lehnt Cloud-Hosts ab", async () => {
    vi.stubEnv("LIBRETRANSLATE_URL", "https://libretranslate.com");
    await expect(
      translateSegmentsWithLibreTranslate({
        texts: ["Hello"],
        targetLang: "de",
      }),
    ).rejects.toMatchObject({ message: "Translate host is not internal (egress guard)." });
  });

  it.each(["fetch failed", "connect ECONNREFUSED 127.0.0.1:5000"])(
    "mappt Netzwerkfehler %s auf Translate service is not configured.",
    async (message) => {
      vi.stubEnv("LIBRETRANSLATE_URL", "http://127.0.0.1:5000");
      const fetchImpl = vi.fn(async () => {
        throw new Error(message);
      });
      await expect(
        translateSegmentsWithLibreTranslate({
          texts: ["Hello"],
          targetLang: "de",
          fetchImpl: fetchImpl as unknown as typeof fetch,
        }),
      ).rejects.toMatchObject({
        name: MailAiUnavailableError.name,
        message: "Translate service is not configured.",
      });
    },
  );
});
