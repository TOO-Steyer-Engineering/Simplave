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

const preflightScript = join(
  process.cwd(),
  "scripts/prod/check-livekit-host.sh",
);
const temporaryDirectories: string[] = [];
const API_SECRET = "host-preflight-secret-never-print";
const validUfw = `Status: active
7881/tcp                  ALLOW       Anywhere
3478/udp                  ALLOW       Anywhere
50000:50050/udp           ALLOW       Anywhere
`;

function writeExecutable(directory: string, name: string, source: string) {
  const path = join(directory, name);
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

function runPreflight(options: {
  caddyfile?: string;
  envContents?: string;
  ufw?: string;
  caddyValid?: boolean;
} = {}) {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-livekit-host-"));
  temporaryDirectories.push(directory);
  const binDirectory = join(directory, "bin");
  mkdirSync(binDirectory);
  const envFile = join(directory, "easyerp.env");
  const caddyfile = join(directory, "Caddyfile");
  const commandLog = join(directory, "commands.log");

  writeFileSync(
    envFile,
    options.envContents
      ?? [
        "LIVEKIT_API_KEY=host-key",
        `LIVEKIT_API_SECRET=${API_SECRET}`,
        "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
        "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
        "",
      ].join("\n"),
  );
  writeFileSync(
    caddyfile,
    options.caddyfile
      ?? `simplave.example.com {
  request_body /api/livekit/webhook {
    max_size 256KB
  }
  reverse_proxy 127.0.0.1:3500
}
rtc.simplave.example.com {
  reverse_proxy 127.0.0.1:7880
}
`,
  );
  writeFileSync(commandLog, "");

  writeExecutable(
    binDirectory,
    "caddy",
    `#!/usr/bin/env bash
printf 'caddy %s\\n' "$*" >> "$FAKE_COMMAND_LOG"
[[ "$1" == "validate" ]] || exit 90
[[ "$FAKE_CADDY_VALID" == "1" ]]
`,
  );
  writeExecutable(
    binDirectory,
    "ufw",
    `#!/usr/bin/env bash
printf 'ufw %s\\n' "$*" >> "$FAKE_COMMAND_LOG"
[[ "$1" == "status" ]] || exit 91
printf '%s' "$FAKE_UFW_STATUS"
`,
  );

  const envBefore = readFileSync(envFile, "utf8");
  const caddyBefore = readFileSync(caddyfile, "utf8");
  const result = spawnSync("bash", [preflightScript], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDirectory}:${process.env.PATH ?? ""}`,
      CADDYFILE: caddyfile,
      DOMAIN: "simplave.example.com",
      ENV_FILE: envFile,
      FAKE_CADDY_VALID: options.caddyValid === false ? "0" : "1",
      FAKE_COMMAND_LOG: commandLog,
      FAKE_UFW_STATUS: options.ufw ?? validUfw,
    },
  });

  return {
    ...result,
    output: `${result.stdout}${result.stderr}`,
    commands: readFileSync(commandLog, "utf8"),
    envBefore,
    envAfter: readFileSync(envFile, "utf8"),
    caddyBefore,
    caddyAfter: readFileSync(caddyfile, "utf8"),
  };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("check-livekit-host.sh", () => {
  it("validiert Caddy, Env und UFW vollständig read-only", () => {
    const result = runPreflight();

    expect(result.status, result.output).toBe(0);
    expect(result.commands).toContain("caddy validate --config");
    expect(result.commands).toContain("--adapter caddyfile");
    expect(result.commands).toContain("ufw status");
    expect(result.commands).not.toMatch(
      /ufw (allow|delete|enable|disable)|caddy (reload|start|stop)/,
    );
    expect(result.envAfter).toBe(result.envBefore);
    expect(result.caddyAfter).toBe(result.caddyBefore);
    expect(result.output).not.toContain(API_SECRET);
  });

  it("bricht bei fehlendem rtc-vHost mit Bootstrap-Hinweis ab", () => {
    const result = runPreflight({
      caddyfile: `simplave.example.com {
  reverse_proxy 127.0.0.1:3500
}
`,
    });

    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/install-prod|Bootstrap/i);
  });

  it("lehnt Source-limited UFW-Regeln ab", () => {
    const result = runPreflight({
      ufw: validUfw.replace(
        "7881/tcp                  ALLOW       Anywhere",
        "7881/tcp                  ALLOW       203.0.113.9",
      ),
    });

    expect(result.status).not.toBe(0);
    expect(result.output).toContain("7881/tcp");
  });

  it("lehnt doppelte Env-Keys wertfrei ab", () => {
    const result = runPreflight({
      envContents: [
        "LIVEKIT_API_KEY=first-key-never-print",
        "LIVEKIT_API_KEY=second-key-never-print",
        `LIVEKIT_API_SECRET=${API_SECRET}`,
        "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
        "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
        "",
      ].join("\n"),
    });

    expect(result.status).not.toBe(0);
    expect(result.output).not.toContain("first-key-never-print");
    expect(result.output).not.toContain("second-key-never-print");
    expect(result.output).not.toContain(API_SECRET);
  });

  it("enthält keine Host-Mutationsbefehle", () => {
    const source = readFileSync(preflightScript, "utf8");

    expect(source).not.toMatch(/ufw\s+(allow|delete|enable|disable)/);
    expect(source).not.toMatch(/docker\s+(run|rm|start|stop|create)/);
    expect(source).not.toMatch(/systemctl\s+(start|stop|restart|reload)/);
    expect(source).not.toMatch(/caddy\s+(reload|start|stop)/);
  });
});
