import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const smokePath = join(process.cwd(), "scripts/prod/smoke-livekit.sh");
const smokeSource = existsSync(smokePath)
  ? readFileSync(smokePath, "utf8")
  : "";
const healthSource = readFileSync(
  join(process.cwd(), "scripts/prod/lib/public-health.sh"),
  "utf8",
);

function functionBody(name: string, nextName: string) {
  const start = smokeSource.indexOf(`${name}() {`);
  const end = smokeSource.indexOf(`${nextName}() {`, start);
  expect(start, `${name} fehlt`).toBeGreaterThanOrEqual(0);
  expect(end, `${nextName} fehlt`).toBeGreaterThan(start);
  return smokeSource.slice(start, end);
}

describe("smoke-livekit.sh source contract", () => {
  it("exists and has valid Bash syntax", () => {
    expect(existsSync(smokePath)).toBe(true);
    const syntax = spawnSync("bash", ["-n", smokePath], { encoding: "utf8" });
    expect(syntax.status, syntax.stderr).toBe(0);
  });

  it("checks required env keys by presence without sourcing or printing values", () => {
    for (const key of [
      "LIVEKIT_API_KEY",
      "LIVEKIT_API_SECRET",
      "LIVEKIT_WS_URL",
      "LIVEKIT_HEALTH_URL",
    ]) {
      expect(smokeSource).toContain(key);
    }
    expect(smokeSource).toMatch(/run-with-systemd-env\.py/);
    expect(smokeSource).toMatch(/--get/);
    expect(smokeSource).not.toMatch(/def read_key|pattern = re\.compile/);
    expect(smokeSource).not.toMatch(/source\s+["']?\$ENV_FILE/);
    expect(smokeSource).not.toMatch(/\.\s+["']?\$ENV_FILE/);
    expect(smokeSource).not.toMatch(/echo.*LIVEKIT_API_(KEY|SECRET)/);
    expect(smokeSource).not.toMatch(/cat\s+["']?\$ENV_FILE/);
  });

  it("checks container state and loopback readiness with the accepted statuses", () => {
    expect(smokeSource).toContain("docker inspect");
    expect(smokeSource).toMatch(/State\.Running/);
    expect(smokeSource).toContain("127.0.0.1:7880");
    expect(smokeSource).toMatch(/\^2/);
    expect(smokeSource).toMatch(/401\|404/);
    expect(smokeSource).toMatch(/000/);
  });

  it("probes the real signaling route with an invalid-token auth challenge", () => {
    const challenge = functionBody(
      "signaling_auth_challenge_ok",
      "docker_bindings_valid",
    );

    expect(challenge).toMatch(/public_health_livekit_auth_challenge/);
    expect(healthSource).toMatch(/--http1\.1/);
    expect(healthSource).toMatch(/--resolve/);
    expect(healthSource).toMatch(/\/rtc\?access_token=/);
    expect(healthSource).toMatch(/Upgrade:\s*websocket/i);
    expect(healthSource).toMatch(/Connection:\s*Upgrade/i);
    expect(healthSource).toMatch(/401/);
    expect(healthSource).toMatch(/invalid .*token|could not parse token/i);
    expect(healthSource).not.toMatch(/\^2|404|426/);
  });

  it("checks rtc and turn DNS against the configured origin", () => {
    expect(smokeSource).toMatch(/public_health_media_dns_matches_origin/);
    expect(smokeSource).toMatch(/ORIGIN_IP/);
    expect(smokeSource).toMatch(/ORIGIN_IPV6/);
    expect(smokeSource).toMatch(/\bdig\b/);
  });

  it("checks published and listening TCP 7881", () => {
    expect(smokeSource).toMatch(/7881\/tcp/);
    expect(smokeSource).toMatch(/PortBindings/);
    expect(smokeSource).toMatch(/\bss\b/);
  });

  it("checks UDP/TURN declarations through inspect, config, and firewall only", () => {
    expect(smokeSource).toMatch(/3478\/udp/);
    expect(smokeSource).toMatch(/50000-50050\/udp/);
    expect(smokeSource).toMatch(/\/etc\/easyerp\/livekit-runtime\.yaml/);
    expect(smokeSource).toMatch(/ufw status/);
    expect(smokeSource).toMatch(/keinen aktiven UDP-Datenfluss/i);
    expect(smokeSource).not.toMatch(/\bnc\s+.*-u/);
    expect(smokeSource).not.toMatch(/\bsocat\b/);
  });

  it("prüft den Webhook-Vertrag ohne Key-Wert auszugeben", () => {
    expect(smokeSource).toContain("webhook");
    expect(smokeSource).toContain(
      "https://${DOMAIN}/api/livekit/webhook",
    );
    expect(smokeSource).not.toMatch(/echo.*LIVEKIT_API_KEY/);
  });

  it("remains read-only", () => {
    expect(smokeSource).not.toMatch(/docker\s+(run|rm|create|start|stop)/);
    expect(smokeSource).not.toMatch(/ufw\s+(allow|delete|enable|disable)/);
  });
});
