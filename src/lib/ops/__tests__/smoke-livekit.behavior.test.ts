import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const smokePath = join(process.cwd(), "scripts/prod/smoke-livekit.sh");
const temporaryDirectories: string[] = [];
const API_KEY = "smoke-api-key-never-print";
const API_SECRET = "smoke-api-secret-never-print";
const ORIGIN_IP = "203.0.113.10";

const validConfig = `port: 7880
rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 50050
  use_external_ip: true
turn:
  enabled: true
  domain: turn.simplave.example.com
  udp_port: 3478
webhook:
  api_key: "${API_KEY}"
  urls:
    - "https://simplave.example.com/api/livekit/webhook"
`;

const validUfw = `Status: active
7881/tcp                  ALLOW       Anywhere
3478/udp                  ALLOW       Anywhere
50000:50050/udp           ALLOW       Anywhere
7881/tcp (v6)             ALLOW       Anywhere (v6)
3478/udp (v6)             ALLOW       Anywhere (v6)
50000:50050/udp (v6)      ALLOW       Anywhere (v6)
`;

function dockerInspectJson(includeTcp7881 = true) {
  const bindings: Record<string, Array<{ HostIp: string; HostPort: string }>> = {
    "7880/tcp": [{ HostIp: "127.0.0.1", HostPort: "7880" }],
    "3478/udp": [{ HostIp: "0.0.0.0", HostPort: "3478" }],
  };
  if (includeTcp7881) {
    bindings["7881/tcp"] = [{ HostIp: "0.0.0.0", HostPort: "7881" }];
  }
  for (let port = 50000; port <= 50050; port += 1) {
    bindings[`${port}/udp`] = [
      { HostIp: "0.0.0.0", HostPort: String(port) },
    ];
  }
  return JSON.stringify([
    {
      State: { Running: true },
      HostConfig: { PortBindings: bindings },
      Mounts: [{ Destination: "/etc/livekit.yaml", RW: false }],
    },
  ]);
}

function writeExecutable(directory: string, name: string, source: string) {
  const path = join(directory, name);
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

type SmokeOverrides = {
  challengeStatus?: string;
  challengeBody?: string;
  config?: string;
  dockerJson?: string;
  envMissing?: boolean;
  envContents?: string;
  loopbackCode?: string;
  rtcA?: string;
  rtcAaaa?: string;
  turnA?: string;
  turnAaaa?: string;
  ufw?: string;
};

function runSmoke(overrides: SmokeOverrides = {}) {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-livekit-smoke-"));
  temporaryDirectories.push(directory);
  const binDirectory = join(directory, "bin");
  mkdirSync(binDirectory);
  const envFile = join(directory, "easyerp.env");
  const configFile = join(directory, "livekit.yaml");
  const curlLog = join(directory, "curl-args.log");

  if (!overrides.envMissing) {
    writeFileSync(
      envFile,
      [
        `LIVEKIT_API_KEY=${API_KEY}`,
        `LIVEKIT_API_SECRET=${API_SECRET}`,
        "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
        "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
        "",
      ].join("\n"),
    );
    if (overrides.envContents !== undefined) {
      writeFileSync(envFile, overrides.envContents);
    }
  }
  writeFileSync(configFile, overrides.config ?? validConfig);

  writeExecutable(
    binDirectory,
    "docker",
    `#!/usr/bin/env bash
if [[ "$1" == "inspect" && "$2" == "-f" ]]; then
  printf '%s' "\${FAKE_DOCKER_RUNNING:-true}"
else
  printf '%s' "$FAKE_DOCKER_JSON"
fi
`,
  );
  writeExecutable(
    binDirectory,
    "curl",
    `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$FAKE_CURL_LOG"
case "$*" in
  *127.0.0.1:7880*)
    printf '%s' "$FAKE_LOOPBACK_CODE"
    ;;
  *rtc.simplave.example.com/rtc*)
    if [[ "$*" == *" -i "* || "$*" == "-i "* ]]; then
      printf 'HTTP/1.1 %s\\nContent-Type: text/plain\\n\\n%s\\n__STATUS__:%s' \
        "$FAKE_CHALLENGE_STATUS" "$FAKE_CHALLENGE_BODY" "$FAKE_CHALLENGE_STATUS"
    else
      printf '%s' "$FAKE_CHALLENGE_STATUS"
    fi
    ;;
  *)
    exit 97
    ;;
esac
`,
  );
  writeExecutable(
    binDirectory,
    "dig",
    `#!/usr/bin/env bash
case "$2:$3" in
  rtc.simplave.example.com:A) printf '%s\\n' "$FAKE_RTC_A" ;;
  rtc.simplave.example.com:AAAA) printf '%s\\n' "$FAKE_RTC_AAAA" ;;
  turn.simplave.example.com:A) printf '%s\\n' "$FAKE_TURN_A" ;;
  turn.simplave.example.com:AAAA) printf '%s\\n' "$FAKE_TURN_AAAA" ;;
esac
`,
  );
  writeExecutable(
    binDirectory,
    "ss",
    `#!/usr/bin/env bash
printf '%s\\n' 'LISTEN 0 4096 0.0.0.0:7881 0.0.0.0:*'
`,
  );
  writeExecutable(
    binDirectory,
    "ufw",
    `#!/usr/bin/env bash
printf '%s' "$FAKE_UFW_STATUS"
`,
  );

  // Compatibility fakes keep the old implementation executable during RED.
  writeExecutable(
    binDirectory,
    "getent",
    `#!/usr/bin/env bash
printf '%s\\n' "$FAKE_RTC_A"
`,
  );
  writeExecutable(binDirectory, "openssl", "#!/usr/bin/env bash\nexit 0\n");
  writeExecutable(
    binDirectory,
    "timeout",
    "#!/usr/bin/env bash\nshift\n\"$@\"\n",
  );

  const result = spawnSync("bash", [smokePath], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDirectory}:${process.env.PATH ?? ""}`,
      ENV_FILE: envFile,
      LIVEKIT_CONFIG_PATH: configFile,
      ORIGIN_IP,
      ORIGIN_IPV6: "",
      FAKE_CHALLENGE_BODY: overrides.challengeBody ?? "invalid token",
      FAKE_CHALLENGE_STATUS: overrides.challengeStatus ?? "401",
      FAKE_CURL_LOG: curlLog,
      FAKE_DOCKER_JSON: overrides.dockerJson ?? dockerInspectJson(),
      FAKE_LOOPBACK_CODE: overrides.loopbackCode ?? "200",
      FAKE_RTC_A: overrides.rtcA ?? ORIGIN_IP,
      FAKE_RTC_AAAA: overrides.rtcAaaa ?? "",
      FAKE_TURN_A: overrides.turnA ?? ORIGIN_IP,
      FAKE_TURN_AAAA: overrides.turnAaaa ?? "",
      FAKE_UFW_STATUS: overrides.ufw ?? validUfw,
    },
  });

  return {
    ...result,
    curlArguments: existsSync(curlLog) ? readFileSync(curlLog, "utf8") : "",
    output: `${result.stdout}${result.stderr}`,
  };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("smoke-livekit.sh behavior", () => {
  it("passes a complete read-only production contract", () => {
    const result = runSmoke();

    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain("Signaling-Route/Auth-Challenge");
    expect(result.output).toContain("keinen aktiven UDP-Datenfluss");
    expect(result.curlArguments).toContain("--http1.1");
    expect(result.curlArguments).toContain(
      `--resolve rtc.simplave.example.com:443:${ORIGIN_IP}`,
    );
    expect(result.curlArguments).toContain(
      "https://rtc.simplave.example.com/rtc?access_token=",
    );
  });

  it("rejects a generic 404 from the supposed signaling route", () => {
    const result = runSmoke({
      challengeStatus: "404",
      challengeBody: "not found",
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain("Signaling-Route/Auth-Challenge");
    expect(result.output).toContain("fehlgeschlagen");
  });

  it("rejects an incomplete Docker port publication", () => {
    const result = runSmoke({ dockerJson: dockerInspectJson(false) });

    expect(result.status).toBe(1);
    expect(result.output).toContain("Docker-Portbindungen");
  });

  it("rejects source-limited UFW rules instead of treating them as Anywhere", () => {
    const result = runSmoke({
      ufw: validUfw.replace(
        "7881/tcp                  ALLOW       Anywhere",
        "7881/tcp                  ALLOW       203.0.113.9",
      ),
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain("Firewall-Regel 7881/tcp");
  });

  it("never prints secret values, including on failures", () => {
    const result = runSmoke({ loopbackCode: "500" });

    expect(result.status).toBe(1);
    expect(result.output).not.toContain(API_KEY);
    expect(result.output).not.toContain(API_SECRET);
  });

  it("aggregates independent smoke failures and exits with 1", () => {
    const result = runSmoke({
      challengeStatus: "404",
      challengeBody: "not found",
      dockerJson: dockerInspectJson(false),
      loopbackCode: "500",
      rtcA: "198.51.100.25",
    });

    expect(result.status).toBe(1);
    const count = result.output.match(/ERGEBNIS: (\d+) Prüfung/)?.[1];
    expect(Number(count)).toBeGreaterThanOrEqual(4);
  });

  it("validates rtc and turn keys inside their own YAML sections", () => {
    const result = runSmoke({
      config: validConfig
        .replace("  use_external_ip: true", "  use_external_ip: false")
        .replace("  enabled: true", "  enabled: false")
        .concat("\nother:\n  enabled: true\n"),
    });

    expect(result.status).toBe(1);
    expect(result.output).toContain("LiveKit-Config");
  });

  it("uses exit 2 when the env file is unreadable", () => {
    const result = runSmoke({ envMissing: true });

    expect(result.status).toBe(2);
    expect(result.output).toContain("Env-Datei");
  });

  it("rejects duplicate active env keys without printing either value", () => {
    const result = runSmoke({
      envContents: [
        `LIVEKIT_API_KEY=${API_KEY}`,
        "LIVEKIT_API_KEY=second-key-never-print",
        `LIVEKIT_API_SECRET=${API_SECRET}`,
        "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
        "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
        "",
      ].join("\n"),
    });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/duplicate|Env-Vertrag/i);
    expect(result.output).not.toContain(API_KEY);
    expect(result.output).not.toContain("second-key-never-print");
    expect(result.output).not.toContain(API_SECRET);
  });
});
