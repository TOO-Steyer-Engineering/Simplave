import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const prodDir = join(root, "scripts/prod");
const infraDir = join(root, "infra/livekit");
const docsDir = join(root, "docs/ops");

const ensureScript = readFileSync(join(prodDir, "ensure-livekit.sh"), "utf8");
const installScript = readFileSync(join(prodDir, "install-prod.sh"), "utf8");
const deployScript = readFileSync(join(prodDir, "deploy-prod.sh"), "utf8");
const healthScript = readFileSync(join(prodDir, "lib/public-health.sh"), "utf8");
const livekitYaml = readFileSync(join(infraDir, "livekit.yaml"), "utf8");
const productionDocs = readFileSync(
  join(docsDir, "PRODUKTIONSINSTALLATION.md"),
  "utf8",
);

function shellFunctionBody(
  source: string,
  functionName: string,
  nextFunctionName: string,
) {
  const start = source.indexOf(`${functionName}() {`);
  const end = source.indexOf(`${nextFunctionName}() {`, start);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error(
      `Shell-Funktionsausschnitt fehlt: ${functionName} → ${nextFunctionName}`,
    );
  }
  return source.slice(start, end);
}

describe("ensure-livekit.sh", () => {
  it("liest easyerp.env sicher und prüft LiveKit-Keys ohne Wertausgabe", () => {
    expect(ensureScript).toMatch(/\/etc\/easyerp\/easyerp\.env/);
    expect(ensureScript).toMatch(/LIVEKIT_API_KEY/);
    expect(ensureScript).toMatch(/LIVEKIT_API_SECRET/);
    expect(ensureScript).not.toMatch(/echo.*LIVEKIT_API_(KEY|SECRET)/);
    expect(ensureScript).not.toMatch(/source\s+["']?\$ENV_FILE/);
    expect(ensureScript).not.toMatch(/\.\s+["']?\$ENV_FILE/);
  });

  it("übergibt LIVEKIT_KEYS per temporärer Env-Datei mit mode 600 und trap-Cleanup", () => {
    expect(ensureScript).toMatch(/write_livekit_env_file/);
    expect(ensureScript).toMatch(/mktemp/);
    expect(ensureScript).toMatch(/chmod 600/);
    expect(ensureScript).toMatch(/trap 'handle_exit \$\?' EXIT/);
    expect(ensureScript).toMatch(/--env-file "\$LIVEKIT_ENV_TMP"/);
    expect(ensureScript).toMatch(/cleanup_temporary_files/);
    expect(ensureScript).not.toMatch(/-e ["']?LIVEKIT_KEYS=/);
    expect(ensureScript).not.toMatch(/-e LIVEKIT_KEYS=/);
  });

  it("nutzt einen release-unabhängigen Config-Mount", () => {
    expect(ensureScript).toContain(
      'CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-/etc/easyerp/livekit-runtime.yaml}"',
    );
    expect(ensureScript).toMatch(/\$\{CONFIG_PATH\}:\/etc\/livekit\.yaml:ro/);
    expect(ensureScript).not.toContain(
      'CONFIG_PATH="${LIVEKIT_CONFIG_PATH:-$APP_DIR/',
    );
  });

  it("stellt easyerp-net bereit und zieht das gepinnte Image", () => {
    expect(ensureScript).toMatch(/easyerp-net/);
    expect(ensureScript).toMatch(/livekit\/livekit-server:v1\.8\.3/);
    expect(ensureScript).toMatch(/--restart unless-stopped/);
    expect(ensureScript).toMatch(/--config \/etc\/livekit\.yaml/);
    expect(ensureScript).toMatch(/docker pull "\$IMAGE"/);
  });

  it("bindet Signaling fest auf 127.0.0.1 und ignoriert EASYERP_STACK_BIND_HOST", () => {
    expect(ensureScript).toMatch(/SIGNALING_BIND_HOST="127\.0\.0\.1"/);
    expect(ensureScript).toMatch(/HTTP_PORT=.*7880/);
    expect(ensureScript).toMatch(/TCP_PORT=.*7881/);
    expect(ensureScript).toMatch(/TURN_UDP_PORT=.*3478/);
    expect(ensureScript).toMatch(/RTC_PORT_START=.*50000/);
    expect(ensureScript).toMatch(/RTC_PORT_END=.*50050/);
    expect(ensureScript).toMatch(
      /\$\{SIGNALING_BIND_HOST\}:\$\{HTTP_PORT\}:\$\{HTTP_PORT\}/,
    );
    expect(ensureScript).toMatch(/\$\{TCP_PORT\}:\$\{TCP_PORT\}\/tcp/);
    expect(ensureScript).toMatch(
      /\$\{TURN_UDP_PORT\}:\$\{TURN_UDP_PORT\}\/udp/,
    );
    expect(ensureScript).toMatch(
      /\$\{RTC_PORT_START\}-\$\{RTC_PORT_END\}:\$\{RTC_PORT_START\}-\$\{RTC_PORT_END\}\/udp/,
    );
    expect(ensureScript).not.toMatch(/EASYERP_STACK_BIND_HOST/);
    expect(ensureScript).not.toMatch(/0\.0\.0\.0:7880/);
  });

  it("akzeptiert Readiness nur bei 2xx/401/404 und lehnt 5xx ab", () => {
    expect(ensureScript).toMatch(/livekit_ready_http_code/);
    expect(ensureScript).toMatch(/\^2/);
    expect(ensureScript).toMatch(/401\|404/);
    expect(ensureScript).toMatch(/wait_livekit/);
    expect(ensureScript).toMatch(
      /\[\[ "\$code" != "000" \]\] \|\| return 1/,
    );
  });

  it("bezieht die lokale Image-ID nach docker pull in desired_hash ein", () => {
    expect(ensureScript).toMatch(/local_image_id/);
    expect(ensureScript).toMatch(/docker image inspect -f '\{\{\.Id\}\}'/);
    expect(ensureScript).toMatch(/desired_hash/);
    expect(ensureScript).toMatch(/image_id/);
    expect(ensureScript).toMatch(
      /runtime_hash[\s\S]*WEBHOOK_URL[\s\S]*\| sha256sum/,
    );
  });

  it("nutzt use_external_ip in der Config ohne Secrets", () => {
    expect(livekitYaml).toMatch(/use_external_ip:\s*true/);
    expect(livekitYaml).toMatch(/domain:\s*turn\.__SIMPLAVE_DOMAIN__/);
    expect(livekitYaml).toMatch(/udp_port:\s*3478/);
    expect(livekitYaml).not.toMatch(/api_key|api_secret|LIVEKIT_KEYS/i);
  });

  it("ist idempotent und recreated nur bei Image-/Config-/Env-Änderung", () => {
    expect(ensureScript).toMatch(/desired_hash|config_hash|CONFIG_HASH/i);
    expect(ensureScript).toMatch(/docker inspect/);
    expect(ensureScript).toMatch(/container_hash_label/);
  });

  it("rendert den Webhook-Vertrag ohne API-Secret in eine Runtime-YAML", () => {
    expect(ensureScript).toContain("render-livekit-runtime-config.py");
    expect(ensureScript).toContain(
      "https://${DOMAIN}/api/livekit/webhook",
    );
    expect(ensureScript).toMatch(/chmod 600 "\$CONFIG_PATH"/);
    expect(ensureScript).toMatch(
      /\$\{CONFIG_PATH\}:\/etc\/livekit\.yaml:ro/,
    );
    expect(livekitYaml).not.toMatch(/webhook|api_secret|LIVEKIT_KEYS/i);
  });

  it("nutzt den gemeinsamen Env-Parser statt eigener First-/Last-Wins-Parser", () => {
    expect(ensureScript).toContain("run-with-systemd-env.py");
    expect(ensureScript).toMatch(/--get "\$ENV_FILE"/);
    expect(ensureScript).not.toMatch(/def read_key|pattern = re\.compile/);
  });
});

describe("LiveKit production wiring", () => {
  it("kann für reine Shell-Contract-Tests ohne main-Ausführung gesourced werden", () => {
    expect(installScript).toMatch(
      /\[\[ "\$\{BASH_SOURCE\[0\]\}" == "\$0" \]\]/,
    );
    expect(deployScript).toMatch(
      /\[\[ "\$\{BASH_SOURCE\[0\]\}" == "\$0" \]\]/,
    );
  });

  it("ergänzt nur fehlende öffentliche und lokale LiveKit-URLs", () => {
    expect(installScript).toContain(
      'ensure_env_default "LIVEKIT_WS_URL" "wss://rtc.${DOMAIN}"',
    );
    expect(installScript).toContain(
      'ensure_env_default "LIVEKIT_HEALTH_URL" "http://127.0.0.1:7880/"',
    );
    expect(installScript).not.toContain("set_env_value()");
    expect(installScript).not.toContain(
      'LIVEKIT_HEALTH_URL=https://rtc.${DOMAIN}/',
    );
    expect(productionDocs).toContain(
      "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
    );
    expect(productionDocs).toMatch(/Migration erfolgt manuell/i);
  });

  it("terminiert rtc-TLS in Caddy und proxyt nur Signaling auf Loopback", () => {
    expect(installScript).toContain('rtc.${DOMAIN}');
    expect(installScript).toContain("reverse_proxy 127.0.0.1:7880");
    expect(installScript).not.toContain('turn.${DOMAIN} {');
  });

  it("begrenzt Webhook-Bodies mit Caddy-Standardmitteln ohne Rate-Limit-Plugin", () => {
    expect(installScript).toContain(
      "request_body /api/livekit/webhook",
    );
    expect(installScript).toMatch(/max_size 256KB/);
    expect(installScript).not.toMatch(/rate_limit|github\.com\/mholt\/caddy-ratelimit/i);
    expect(productionDocs).toMatch(/256KB/);
    expect(productionDocs).toMatch(/ohne Rate-Limit-Plugin/i);
  });

  it("öffnet die Medienports ohne Fehler zu verschlucken", () => {
    expect(installScript).toContain("require_cmd ufw");
    for (const rule of [
      "ufw allow 7881/tcp",
      "ufw allow 3478/udp",
      "ufw allow 50000:50050/udp",
    ]) {
      const line = installScript
        .split("\n")
        .find((candidate) => candidate.includes(rule));
      expect(line).toBeDefined();
      expect(line).not.toContain("|| true");
    }
    expect(installScript).not.toContain("ufw allow 7880");
  });

  it("führt den aufwendigen LiveKit-Abgleich vor dem App-Swap aus", () => {
    const preSwapBody = shellFunctionBody(
      deployScript,
      "swap_with_livekit",
      "wait_health",
    );
    expect(preSwapBody.indexOf("check_livekit_host_before_swap")).toBeGreaterThan(
      -1,
    );
    expect(preSwapBody.indexOf("ensure_livekit_before_swap")).toBeGreaterThan(
      -1,
    );
    expect(preSwapBody.indexOf("check_livekit_host_before_swap")).toBeLessThan(
      preSwapBody.indexOf("ensure_livekit_before_swap"),
    );
    const afterPreflight = preSwapBody.slice(
      preSwapBody.indexOf("check_livekit_host_before_swap"),
    );
    expect(afterPreflight.indexOf("ensure_livekit_before_swap")).toBeLessThan(
      afterPreflight.indexOf("swap_release"),
    );

    const swapBody = shellFunctionBody(
      deployScript,
      "swap_release",
      "rollback_to_previous",
    );
    expect(swapBody).not.toContain("ensure_livekit");
    expect(swapBody).toContain("systemctl stop easyerp");
    expect(swapBody).toContain('mv "$APP_DIR" "$PREV_DIR"');
    expect(swapBody).toContain("restore_live_data");
  });

  it("hält LiveKit als rollbackfähiges separates Infrastruktur-Upgrade", () => {
    expect(installScript).toContain("/etc/easyerp/livekit-runtime.yaml");
    expect(deployScript).toContain("/etc/easyerp/livekit-runtime.yaml");
    expect(ensureScript).toContain("LIVEKIT_SOURCE_CONFIG_PATH");
    expect(deployScript).toContain('APP_DIR="$STAGING_DIR"');
    expect(ensureScript).toContain("rollback_transaction");
    expect(ensureScript).toContain("ROLLBACK_CONTAINER");
    expect(ensureScript).toContain("restore_previous_config");
    expect(ensureScript).not.toMatch(/docker logs/);

    const rollbackBody = shellFunctionBody(
      deployScript,
      "rollback_to_previous",
      "check_livekit_host_before_swap",
    );
    expect(rollbackBody).not.toMatch(/livekit/i);
  });

  it("bindet --swap an Pre-Swap-Ensure und lässt --rollback app-only", () => {
    const commandDispatch = deployScript.slice(
      deployScript.lastIndexOf('case "${1:-}" in'),
    );
    expect(commandDispatch).toMatch(/--swap\)[\s\S]*swap_with_livekit/);
    expect(commandDispatch).toMatch(
      /--rollback\)[\s\S]*rollback_to_previous/,
    );
    expect(productionDocs).toContain(
      "rollbackfähiges Infrastruktur-Upgrade",
    );
    expect(productionDocs).toContain(
      "LiveKit-Ensure stellt bei Fehlern",
    );
  });

  it("behandelt die Build-Env als Daten statt Shell-Code", () => {
    for (const script of [installScript, deployScript]) {
      expect(script).toContain("run-with-systemd-env.py");
      expect(script).not.toMatch(/source\s+["']?\$ENV_FILE/);
      expect(script).not.toMatch(/\.\s+["']?\$ENV_FILE/);
      expect(script).not.toMatch(/eval\s/);
    }
  });

  it("erzeugt fehlende LiveKit-Secrets einmalig und gibt sie nicht aus", () => {
    expect(installScript).toContain("ensure_generated_livekit_secret");
    expect(installScript).toContain('ensure_generated_livekit_secret "LIVEKIT_API_KEY" 8');
    expect(installScript).toContain('ensure_generated_livekit_secret "LIVEKIT_API_SECRET" 32');
    expect(installScript).toContain("secrets.token_hex");
    expect(installScript).toContain("Wert wird nicht ausgegeben");
    expect(installScript).not.toMatch(/echo.*LIVEKIT_API_KEY/);
    expect(installScript).not.toContain(
      "# LIVEKIT_API_KEY=  # Erforderlich: vor der Installation mit einem echten Secret belegen.",
    );
  });

  it("lässt ausschließlich ensure-livekit.sh den Container abgleichen", () => {
    expect(installScript).toContain("scripts/prod/ensure-livekit.sh");
    expect(deployScript).toContain("scripts/prod/ensure-livekit.sh");
    expect(installScript).not.toMatch(/docker (run|create).*livekit/i);
    expect(deployScript).not.toMatch(/docker (run|create).*livekit/i);
  });

  it("prüft rtc-DNS und HTTPS, turn dagegen ausschließlich als DNS-Ziel", () => {
    expect(healthScript).toContain('rtc.${domain}');
    expect(healthScript).toContain('turn.${domain}');
    expect(healthScript).toContain(
      'https://${rtc_domain}/rtc?access_token=${invalid_token}',
    );
    expect(healthScript).not.toContain('https://${turn_domain}');
    expect(healthScript).not.toContain('http://${turn_domain}');
  });

  it("dokumentiert stabilen Config-Pfad, IPv6-Erwartung und kurze App-Downtime", () => {
    expect(productionDocs).toContain("/etc/easyerp/livekit-runtime.yaml");
    expect(productionDocs).toContain("ORIGIN_IPV6");
    expect(productionDocs).toMatch(/3–10 Sekunden/);
    expect(productionDocs).toMatch(/bevor.*App-Swap/i);
  });

  it("behandelt fehlgeschlagenen Installer-Health standardmäßig als Fehler", () => {
    expect(installScript).not.toMatch(/wait_health\s*\|\|\s*true/);
    expect(installScript).toContain("EASYERP_ALLOW_UNHEALTHY_INSTALL");
    expect(productionDocs).toContain(
      "EASYERP_ALLOW_UNHEALTHY_INSTALL=1",
    );
    expect(productionDocs).toMatch(/standardmäßig.*fehl/i);
  });
});

function runInstallerEnvWrite(initialContents: string, runs = 1) {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-install-env-"));
  const envFile = join(directory, "easyerp.env");
  writeFileSync(envFile, initialContents);

  const result = spawnSync(
    "bash",
    [
      "-c",
      `
source "$1"
ENV_FILE="$2"
DOMAIN="simplave.example.com"
APP_USER="group-does-not-exist"
for _ in $(seq 1 "$RUNS"); do
  write_env_file
done
`,
      "bash",
      join(prodDir, "install-prod.sh"),
      envFile,
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        APP_DIR: root,
        RUNS: String(runs),
      },
    },
  );

  const contents = readFileSync(envFile, "utf8");
  rmSync(directory, { recursive: true, force: true });
  return { ...result, contents };
}

describe("installer LiveKit env defaults", () => {
  it("erhält aktive benutzerdefinierte URLs und warnt ohne Werte oder Secrets", () => {
    const customWs = "wss://rtc.custom.example";
    const customHealth = "http://10.0.0.8:7880";
    const secret = "never-print-this-secret";
    const result = runInstallerEnvWrite(
      [
        `LIVEKIT_WS_URL=${customWs}`,
        `LIVEKIT_HEALTH_URL=${customHealth}`,
        `LIVEKIT_API_KEY=${secret}`,
        "LIVEKIT_API_SECRET=also-secret",
        "",
      ].join("\n"),
    );

    expect(result.status).toBe(0);
    expect(result.contents).toContain(`LIVEKIT_WS_URL=${customWs}`);
    expect(result.contents).toContain(`LIVEKIT_HEALTH_URL=${customHealth}`);
    expect(result.stdout).toContain("LIVEKIT_WS_URL");
    expect(result.stdout).toContain("LIVEKIT_HEALTH_URL");
    expect(result.stdout).not.toContain(customWs);
    expect(result.stdout).not.toContain(customHealth);
    expect(result.stdout).not.toContain(secret);
  });

  it("ergänzt fehlende Defaults genau einmal", () => {
    const result = runInstallerEnvWrite(
      "LIVEKIT_API_KEY=key\nLIVEKIT_API_SECRET=secret\n",
      2,
    );
    expect(result.status).toBe(0);
    expect(result.contents.match(/^LIVEKIT_WS_URL=/gm)).toHaveLength(1);
    expect(result.contents.match(/^LIVEKIT_HEALTH_URL=/gm)).toHaveLength(1);
    expect(result.contents).toContain(
      "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
    );
    expect(result.contents).toContain(
      "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
    );
    expect(result.stdout).not.toContain("secret");
  });
});

function runMediaDnsCheck(options: {
  a: string;
  aaaa: string;
  expectedIpv6?: string;
}) {
  return spawnSync(
    "bash",
    [
      "-c",
      `
set -euo pipefail
source "$1"
public_health_dns_summary() {
  if [[ "$2" == "A" ]]; then
    printf '%s\\n' "$MOCK_A"
  else
    printf '%s\\n' "$MOCK_AAAA"
  fi
}
public_health_media_dns_matches_origin \
  "rtc.simplave.example.com" \
  "203.0.113.10" \
  "$EXPECTED_IPV6"
`,
      "bash",
      join(prodDir, "lib/public-health.sh"),
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        MOCK_A: options.a,
        MOCK_AAAA: options.aaaa,
        EXPECTED_IPV6: options.expectedIpv6 ?? "",
      },
    },
  );
}

describe("public health media DNS", () => {
  it("lehnt einen unerwarteten AAAA-Record bei IPv4-only ab", () => {
    const result = runMediaDnsCheck({
      a: "203.0.113.10",
      aaaa: "2001:db8::9",
    });
    expect(result.status).not.toBe(0);
  });

  it("akzeptiert A plus explizit erwarteten AAAA-Record", () => {
    const result = runMediaDnsCheck({
      a: "203.0.113.10",
      aaaa: "2001:db8::1",
      expectedIpv6: "2001:db8::1",
    });
    expect(result.status).toBe(0);
  });

  it("lehnt einen vom erwarteten IPv6-Ziel abweichenden AAAA-Record ab", () => {
    const result = runMediaDnsCheck({
      a: "203.0.113.10",
      aaaa: "2001:db8::9",
      expectedIpv6: "2001:db8::1",
    });
    expect(result.status).not.toBe(0);
  });
});
