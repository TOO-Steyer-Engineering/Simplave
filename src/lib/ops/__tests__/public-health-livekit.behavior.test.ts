import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const healthLib = join(process.cwd(), "scripts/prod/lib/public-health.sh");
const temporaryDirectories: string[] = [];

function runChallenge(status: string, body: string) {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-public-health-"));
  temporaryDirectories.push(directory);
  const binDirectory = join(directory, "bin");
  mkdirSync(binDirectory);
  const curlLog = join(directory, "curl.log");
  const curlPath = join(binDirectory, "curl");
  writeFileSync(
    curlPath,
    `#!/usr/bin/env bash
printf '%s\\n' "$*" > "$FAKE_CURL_LOG"
printf 'HTTP/1.1 %s\\nContent-Type: text/plain\\n\\n%s\\n__STATUS__:%s' \
  "$FAKE_STATUS" "$FAKE_BODY" "$FAKE_STATUS"
`,
  );
  chmodSync(curlPath, 0o755);

  const result = spawnSync(
    "bash",
    [
      "-c",
      'source "$1"\npublic_health_livekit_ready rtc.simplave.example.com 203.0.113.10',
      "bash",
      healthLib,
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${binDirectory}:${process.env.PATH ?? ""}`,
        FAKE_BODY: body,
        FAKE_CURL_LOG: curlLog,
        FAKE_STATUS: status,
      },
    },
  );

  return {
    ...result,
    curlArguments: readFileSync(curlLog, "utf8"),
  };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("public_health_livekit_ready", () => {
  it("nutzt dieselbe WebSocket-Auth-Challenge wie der Production-Smoke", () => {
    const result = runChallenge("401", "invalid token");

    expect(result.status).toBe(0);
    expect(result.curlArguments).toContain("--http1.1");
    expect(result.curlArguments).toContain("Connection: Upgrade");
    expect(result.curlArguments).toContain("Upgrade: websocket");
    expect(result.curlArguments).toContain(
      "Sec-WebSocket-Key: MDEyMzQ1Njc4OWFiY2RlZg==",
    );
    expect(result.curlArguments).toContain(
      "https://rtc.simplave.example.com/rtc?access_token=",
    );
    expect(result.curlArguments).toContain(
      "--resolve rtc.simplave.example.com:443:203.0.113.10",
    );
  });

  it.each([
    ["200", "ok"],
    ["404", "not found"],
    ["401", "generic unauthorized"],
  ])("lehnt generische Antwort %s ab", (status, body) => {
    expect(runChallenge(status, body).status).not.toBe(0);
  });
});
