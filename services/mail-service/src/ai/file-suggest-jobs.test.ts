import { afterEach, describe, expect, it } from "vitest";

import {
  appFileSuggestUrl,
  FILE_SUGGEST_FETCH_TIMEOUT_MS,
  fileSuggestDeadLetterAction,
  shouldCountFileSuggestJobAsFailed,
} from "./file-suggest-jobs.js";

const ENV_KEYS = [
  "EASYERP_PUBLIC_APP_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SITE_URL",
  "EASYERP_APP_URL",
] as const;

describe("appFileSuggestUrl", () => {
  const saved: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  function clearAppUrlEnv(): void {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  }

  it("nutzt EASYERP_PUBLIC_APP_URL mit hoechster Prioritaet", () => {
    clearAppUrlEnv();
    process.env.EASYERP_PUBLIC_APP_URL = "https://simplave.example.com";
    process.env.NEXT_PUBLIC_APP_URL = "https://ignored.example";

    expect(appFileSuggestUrl()).toBe(
      "https://simplave.example.com/api/internal/mail-ai/file-suggest",
    );
  });

  it("faellt auf NEXT_PUBLIC_APP_URL zurueck", () => {
    clearAppUrlEnv();
    process.env.NEXT_PUBLIC_APP_URL = "https://fallback.example/";

    expect(appFileSuggestUrl()).toBe("https://fallback.example/api/internal/mail-ai/file-suggest");
  });

  it("entfernt trailing slashes", () => {
    clearAppUrlEnv();
    process.env.EASYERP_PUBLIC_APP_URL = "https://simplave.example.com///";

    expect(appFileSuggestUrl()).toBe(
      "https://simplave.example.com/api/internal/mail-ai/file-suggest",
    );
  });

  it("wirft wenn keine App-URL gesetzt ist", () => {
    clearAppUrlEnv();

    expect(() => appFileSuggestUrl()).toThrow(/EASYERP_PUBLIC_APP_URL/);
  });
});

describe("shouldCountFileSuggestJobAsFailed", () => {
  it("zaehlt nur tote message.file_suggest Jobs", () => {
    expect(shouldCountFileSuggestJobAsFailed("message.file_suggest", "dead")).toBe(true);
    expect(shouldCountFileSuggestJobAsFailed("message.file_suggest", "retried")).toBe(false);
    expect(shouldCountFileSuggestJobAsFailed("mailbox.file_suggest_run", "dead")).toBe(false);
  });
});

describe("fileSuggestDeadLetterAction", () => {
  it("laesst einen toten Parent-Lauf fehlschlagen statt ewig pending", () => {
    expect(fileSuggestDeadLetterAction("mailbox.file_suggest_run", "dead")).toBe("fail_run");
    expect(fileSuggestDeadLetterAction("mailbox.file_suggest_run", "retried")).toBe("none");
    expect(fileSuggestDeadLetterAction("message.file_suggest", "dead")).toBe("count_failed");
    expect(fileSuggestDeadLetterAction("message.file_suggest", "retried")).toBe("none");
  });
});

describe("FILE_SUGGEST_FETCH_TIMEOUT_MS", () => {
  it("begrenzt den HTTP-Call damit der Worker nicht in der Transaktion haengt", () => {
    expect(FILE_SUGGEST_FETCH_TIMEOUT_MS).toBeGreaterThanOrEqual(30_000);
    expect(FILE_SUGGEST_FETCH_TIMEOUT_MS).toBeLessThanOrEqual(120_000);
  });
});
