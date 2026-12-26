import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const renderer = join(
  process.cwd(),
  "scripts/prod/lib/render-livekit-runtime-config.py",
);
const temporaryDirectories: string[] = [];
const webhookUrl = "https://simplave.example.com/api/livekit/webhook";

function createFixture() {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-livekit-runtime-"));
  temporaryDirectories.push(directory);
  const source = join(directory, "livekit.yaml");
  const output = join(directory, "livekit-runtime.yaml");
  writeFileSync(
    source,
    [
      "port: 7880",
      "rtc:",
      "  tcp_port: 7881",
      "turn:",
      "  enabled: true",
      "",
    ].join("\n"),
  );
  return { source, output };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("render-livekit-runtime-config.py", () => {
  it("rendert deterministisch nur Key-ID und feste Webhook-URL mit mode 600", () => {
    const fixture = createFixture();
    const args = [
      renderer,
      fixture.source,
      fixture.output,
      "livekit-key_123",
      webhookUrl,
    ];

    const first = spawnSync("python3", args, { encoding: "utf8" });
    expect(first.status, first.stderr).toBe(0);
    const firstContents = readFileSync(fixture.output, "utf8");

    const second = spawnSync("python3", args, { encoding: "utf8" });
    expect(second.status, second.stderr).toBe(0);
    expect(readFileSync(fixture.output, "utf8")).toBe(firstContents);
    expect(firstContents).toContain('api_key: "livekit-key_123"');
    expect(firstContents).toContain(`- "${webhookUrl}"`);
    expect(firstContents).not.toMatch(/api_secret|LIVEKIT_KEYS/i);
    expect(statSync(fixture.output).mode & 0o777).toBe(0o600);
  });

  it.each([
    ["bad key", "key with spaces", webhookUrl],
    ["bad URL", "valid-key", "https://attacker.invalid/webhook"],
    [
      "URL with query",
      "valid-key",
      `${webhookUrl}?token=must-not-be-accepted`,
    ],
  ])("lehnt %s ab und erhält eine vorhandene Runtime-Config", (_name, key, url) => {
    const fixture = createFixture();
    writeFileSync(fixture.output, "stable-runtime\n", { mode: 0o600 });

    const result = spawnSync(
      "python3",
      [renderer, fixture.source, fixture.output, key, url],
      { encoding: "utf8" },
    );

    expect(result.status).not.toBe(0);
    expect(readFileSync(fixture.output, "utf8")).toBe("stable-runtime\n");
    expect(`${result.stdout}${result.stderr}`).not.toContain(key);
    expect(`${result.stdout}${result.stderr}`).not.toContain(url);
  });
});
