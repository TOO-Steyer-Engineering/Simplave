import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../..",
);
const scriptPath = path.join(repoRoot, "scripts/prod/deploy-prod.sh");

function printPlan(env: Record<string, string> = {}) {
  const stdout = execFileSync("bash", [scriptPath, "--print-plan"], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return JSON.parse(stdout) as {
    liveDir: string;
    stagingDir: string;
    previousDir: string;
    buildDir: string;
    syncExcludes: string[];
    preserveFromLive: string[];
    restart: string[];
    doNotRestart: string[];
  };
}

function runAppFunction(
  functionName: "swap_release" | "rollback_to_previous",
  dirs: { liveDir: string; stagingDir: string; previousDir: string },
) {
  return spawnSync(
    "bash",
    [
      "-c",
      `source "$1"\n"$2"`,
      "bash",
      scriptPath,
      functionName,
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        APP_DIR: dirs.liveDir,
        STAGING_DIR: dirs.stagingDir,
        PREV_DIR: dirs.previousDir,
        SKIP_SYSTEMD: "1",
      },
    },
  );
}

function runSourcedContract(body: string) {
  return spawnSync(
    "bash",
    ["-c", `source "$1"\n${body}`, "bash", scriptPath],
    {
      encoding: "utf8",
      env: { ...process.env },
    },
  );
}

describe("deploy-prod.sh", () => {
  it("baut in einem Geschwister-Staging-Verzeichnis, nicht live", () => {
    const plan = printPlan();
    expect(plan.liveDir).toBe("/opt/easyerp");
    expect(plan.stagingDir).toBe("/opt/easyerp-staging");
    expect(plan.previousDir).toBe("/opt/easyerp-prev");
    expect(plan.buildDir).toBe(plan.stagingDir);
    expect(plan.buildDir).not.toBe(plan.liveDir);
  });

  it("kopiert .next, node_modules und data nicht aus Live ins Staging", () => {
    const plan = printPlan();
    expect(plan.syncExcludes).toEqual(
      expect.arrayContaining([
        ".next",
        "node_modules",
        "data",
        "tmp",
        "marketing-site",
        "Simplave",
      ]),
    );
  });

  it("startet nach dem Tausch nur easyerp neu, nicht caddy oder docker", () => {
    const plan = printPlan();
    expect(plan.restart).toEqual(["easyerp"]);
    expect(plan.doNotRestart).toEqual(
      expect.arrayContaining(["caddy", "docker"]),
    );
  });

  it("tauscht echte Temp-Verzeichnisse und behält Live-data", () => {
    const root = mkdtempSync(path.join(tmpdir(), "easyerp-deploy-"));
    const liveDir = path.join(root, "easyerp");
    const stagingDir = path.join(root, "easyerp-staging");
    const previousDir = path.join(root, "easyerp-prev");

    mkdirSync(path.join(liveDir, ".next"), { recursive: true });
    mkdirSync(path.join(liveDir, "data"), { recursive: true });
    writeFileSync(path.join(liveDir, ".next", "BUILD_ID"), "old");
    writeFileSync(
      path.join(liveDir, "data", "runtime-config.json"),
      '{"keep":true}',
    );

    mkdirSync(path.join(stagingDir, ".next"), { recursive: true });
    mkdirSync(path.join(stagingDir, "data"), { recursive: true });
    writeFileSync(path.join(stagingDir, ".next", "BUILD_ID"), "new");
    writeFileSync(
      path.join(stagingDir, "data", "runtime-config.json"),
      '{"keep":false}',
    );

    try {
      const result = runAppFunction("swap_release", {
        liveDir,
        stagingDir,
        previousDir,
      });
      expect(result.status).toBe(0);
      expect(
        readFileSync(path.join(liveDir, ".next", "BUILD_ID"), "utf8"),
      ).toBe("new");
      expect(
        readFileSync(
          path.join(liveDir, "data", "runtime-config.json"),
          "utf8",
        ),
      ).toBe('{"keep":true}');
      expect(
        readFileSync(path.join(previousDir, ".next", "BUILD_ID"), "utf8"),
      ).toBe("old");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rollt echte Temp-Verzeichnisse zurück und erhält Live-data", () => {
    const root = mkdtempSync(path.join(tmpdir(), "easyerp-rollback-"));
    const liveDir = path.join(root, "easyerp");
    const stagingDir = path.join(root, "easyerp-staging");
    const previousDir = path.join(root, "easyerp-prev");

    mkdirSync(path.join(liveDir, ".next"), { recursive: true });
    mkdirSync(path.join(liveDir, "data"), { recursive: true });
    writeFileSync(path.join(liveDir, ".next", "BUILD_ID"), "new");
    writeFileSync(
      path.join(liveDir, "data", "runtime-config.json"),
      '{"keep":true}',
    );

    mkdirSync(path.join(previousDir, ".next"), { recursive: true });
    writeFileSync(path.join(previousDir, ".next", "BUILD_ID"), "old");

    try {
      const result = runAppFunction("rollback_to_previous", {
        liveDir,
        stagingDir,
        previousDir,
      });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toMatch(/Rollback ausgeführt/);
      expect(
        readFileSync(path.join(liveDir, ".next", "BUILD_ID"), "utf8"),
      ).toBe("old");
      expect(
        readFileSync(
          path.join(liveDir, "data", "runtime-config.json"),
          "utf8",
        ),
      ).toBe('{"keep":true}');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("bricht bei fehlgeschlagenem Pre-Swap-LiveKit ab, bevor App-Swap läuft", () => {
    const result = runSourcedContract(`
check_livekit_host_before_swap() {
  printf 'preflight-ok\\n'
}
ensure_livekit_before_swap() {
  printf 'ensure-attempt\\n'
  return 1
}
swap_release() {
  printf 'unexpected-swap\\n'
}
if swap_with_livekit; then
  exit 91
fi
`);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("ensure-attempt");
    expect(result.stdout).not.toContain("unexpected-swap");
  });

  it("führt Host-Preflight vor Ensure und App-Swap aus", () => {
    const result = runSourcedContract(`
check_livekit_host_before_swap() {
  printf '01-preflight\\n'
}
ensure_livekit_before_swap() {
  printf '02-ensure\\n'
}
swap_release() {
  printf '03-swap\\n'
}
swap_with_livekit
`);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("01-preflight");
    expect(result.stdout).toContain("02-ensure");
    expect(result.stdout).toContain("03-swap");
    expect(result.stdout.indexOf("01-preflight")).toBeLessThan(
      result.stdout.indexOf("02-ensure"),
    );
    expect(result.stdout.indexOf("02-ensure")).toBeLessThan(
      result.stdout.indexOf("03-swap"),
    );
  });

  it("bricht ohne Host-Bootstrap vor Ensure und Swap ab", () => {
    const result = runSourcedContract(`
check_livekit_host_before_swap() {
  printf 'bootstrap-missing\\n'
  return 1
}
ensure_livekit_before_swap() {
  printf 'unexpected-ensure\\n'
}
swap_release() {
  printf 'unexpected-swap\\n'
}
if swap_with_livekit; then
  exit 91
fi
`);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("bootstrap-missing");
    expect(result.stdout).not.toContain("unexpected-ensure");
    expect(result.stdout).not.toContain("unexpected-swap");
  });
});
