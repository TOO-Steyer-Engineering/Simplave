import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const installScript = join(process.cwd(), "scripts/prod/install-prod.sh");

function runMain(allowUnhealthy: boolean) {
  return spawnSync(
    "bash",
    [
      "-c",
      `
source "$1"
need_root() { :; }
log() { :; }
install_base_packages() { :; }
install_ocr_packages() { :; }
install_node22() { :; }
install_docker() { :; }
install_caddy() { :; }
ensure_app_user() { :; }
ensure_deploy_key_hint() { :; }
clone_or_update_repo() { :; }
write_npmrc() { :; }
write_env_file() { :; }
npm_install_and_build() { :; }
write_systemd_unit() { :; }
write_caddyfile() { :; }
configure_firewall() { :; }
ensure_livekit() { :; }
ensure_penpot() { :; }
fix_ownership() { :; }
start_services() { :; }
wait_health() {
  printf 'health-failed\\n'
  return 1
}
print_next_steps() {
  printf 'next-steps\\n'
}
main
`,
      "bash",
      installScript,
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        EASYERP_ALLOW_UNHEALTHY_INSTALL: allowUnhealthy ? "1" : "0",
      },
    },
  );
}

describe("install-prod health gate", () => {
  it("bricht standardmäßig nonzero ab und druckt keine Erfolgsschritte", () => {
    const result = runMain(false);

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain("health-failed");
    expect(`${result.stdout}${result.stderr}`).not.toContain("next-steps");
  });

  it("erlaubt nur den expliziten lauten Override", () => {
    const result = runMain(true);
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(0);
    expect(output).toContain("WARN");
    expect(output).toContain("EASYERP_ALLOW_UNHEALTHY_INSTALL=1");
    expect(output).toContain("next-steps");
  });

  it("enthält kein stilles wait_health || true mehr", () => {
    const source = readFileSync(installScript, "utf8");

    expect(source).not.toMatch(/wait_health\s*\|\|\s*true/);
  });

  it("erzeugt LiveKit-Secrets einmal und gibt sie nicht aus", () => {
    const directory = mkdtempSync(join(tmpdir(), "easyerp-install-env-"));
    const envFile = join(directory, "easyerp.env");
    const runner = join(process.cwd(), "scripts/prod/lib/run-with-systemd-env.py");
    const run = () =>
      spawnSync(
        "bash",
        [
          "-c",
          `
source "$1"
ENV_FILE="$2"
ENV_RUNNER="$3"
DOMAIN=example.test
APP_PORT=3500
APP_USER=easyerp
write_env_file
`,
          "bash",
          installScript,
          envFile,
          runner,
        ],
        { encoding: "utf8" },
      );

    const first = run();
    expect(first.status).toBe(0);
    const output = `${first.stdout}${first.stderr}`;
    expect(output).toContain("LIVEKIT_API_KEY erzeugt");
    expect(output).toContain("Wert wird nicht ausgegeben");

    const contents = readFileSync(envFile, "utf8");
    const key = contents.match(/^LIVEKIT_API_KEY=([0-9a-f]{16})$/m)?.[1];
    const secret = contents.match(/^LIVEKIT_API_SECRET=([0-9a-f]{64})$/m)?.[1];
    expect(key).toBeTruthy();
    expect(secret).toBeTruthy();
    expect(output).not.toContain(key);
    expect(output).not.toContain(secret);

    const second = run();
    expect(second.status).toBe(0);
    expect(readFileSync(envFile, "utf8").match(/^LIVEKIT_API_KEY=/gm)).toHaveLength(1);
    expect(readFileSync(envFile, "utf8").match(/^LIVEKIT_API_SECRET=/gm)).toHaveLength(1);
  });
});
