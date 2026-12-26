import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const repoRoot = process.cwd();
const runner = join(
  repoRoot,
  "scripts/prod/lib/run-with-systemd-env.py",
);
const tempDirs: string[] = [];

function createTempDir() {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-systemd-env-"));
  tempDirs.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("run-with-systemd-env.py", () => {
  it("ist als versionierter sicherer Runner vorhanden", () => {
    expect(existsSync(runner)).toBe(true);
    expect(readFileSync(runner, "utf8")).not.toMatch(
      /shell\s*=\s*True|eval\(|exec\(/,
    );
  });

  it("übergibt Leerzeichen, Dollar, Backticks und Metazeichen ohne Ausführung", () => {
    const directory = createTempDir();
    const envFile = join(directory, "easyerp.env");
    const sentinel = join(directory, "must-not-exist");
    writeFileSync(
      envFile,
      [
        "PLAIN=alpha",
        'SPACED="hello world"',
        `DOLLAR="literal $HOME $(touch ${sentinel})"`,
        `BACKTICKS="\`touch ${sentinel}\`"`,
        "META=value; echo not-a-command && false | true",
        "SINGLE='single quoted $VALUE `still-data`'",
        "",
      ].join("\n"),
    );

    const stdout = execFileSync(
      "python3",
      [
        runner,
        envFile,
        "node",
        "-e",
        "process.stdout.write(JSON.stringify({PLAIN:process.env.PLAIN,SPACED:process.env.SPACED,DOLLAR:process.env.DOLLAR,BACKTICKS:process.env.BACKTICKS,META:process.env.META,SINGLE:process.env.SINGLE}))",
      ],
      { encoding: "utf8" },
    );

    expect(JSON.parse(stdout)).toEqual({
      PLAIN: "alpha",
      SPACED: "hello world",
      DOLLAR: `literal $HOME $(touch ${sentinel})`,
      BACKTICKS: `\`touch ${sentinel}\``,
      META: "value; echo not-a-command && false | true",
      SINGLE: "single quoted $VALUE `still-data`",
    });
    expect(existsSync(sentinel)).toBe(false);
  });

  it("liest einen einzelnen Key im --get-Modus mit identischer Quote-Semantik", () => {
    const directory = createTempDir();
    const envFile = join(directory, "easyerp.env");
    const sentinel = join(directory, "must-not-exist");
    writeFileSync(
      envFile,
      [
        'LIVEKIT_API_KEY="key with spaces"',
        `LIVEKIT_API_SECRET='literal $HOME \`touch ${sentinel}\` ; | &'`,
        "",
      ].join("\n"),
    );

    expect(
      execFileSync(
        "python3",
        [runner, "--get", envFile, "LIVEKIT_API_KEY"],
        { encoding: "utf8" },
      ),
    ).toBe("key with spaces");
    expect(
      execFileSync(
        "python3",
        [runner, "--get", envFile, "LIVEKIT_API_SECRET"],
        { encoding: "utf8" },
      ),
    ).toBe(`literal $HOME \`touch ${sentinel}\` ; | &`);
    expect(existsSync(sentinel)).toBe(false);
  });

  it("lehnt doppelte aktive Keys im --get-Modus wertfrei ab", () => {
    const directory = createTempDir();
    const envFile = join(directory, "duplicate.env");
    writeFileSync(
      envFile,
      [
        "LIVEKIT_API_KEY=first-secret-value",
        "# LIVEKIT_API_KEY=commented-value",
        "LIVEKIT_API_KEY=last-secret-value",
        "",
      ].join("\n"),
    );

    try {
      execFileSync(
        "python3",
        [runner, "--get", envFile, "LIVEKIT_API_KEY"],
        { encoding: "utf8", stdio: "pipe" },
      );
      expect.fail("Doppelte aktive Keys müssen abgelehnt werden");
    } catch (error) {
      const stderr = (error as { stderr?: string }).stderr ?? "";
      expect(stderr).toContain("duplicate environment key");
      expect(stderr).toContain("LIVEKIT_API_KEY");
      expect(stderr).not.toContain("first-secret-value");
      expect(stderr).not.toContain("last-secret-value");
    }
  });

  it("verwendet bei doppelten Keys weder first noch last im Run-Modus", () => {
    const directory = createTempDir();
    const envFile = join(directory, "duplicate-run.env");
    writeFileSync(
      envFile,
      "DUPLICATE=first-secret-value\nDUPLICATE=last-secret-value\n",
    );

    try {
      execFileSync(
        "python3",
        [
          runner,
          envFile,
          "node",
          "-e",
          "process.stdout.write(process.env.DUPLICATE ?? '')",
        ],
        { encoding: "utf8", stdio: "pipe" },
      );
      expect.fail("Doppelte aktive Keys dürfen nicht last-wins sein");
    } catch (error) {
      const stdout = (error as { stdout?: string }).stdout ?? "";
      const stderr = (error as { stderr?: string }).stderr ?? "";
      expect(stdout).toBe("");
      expect(stderr).toContain("duplicate environment key");
      expect(stderr).not.toContain("first-secret-value");
      expect(stderr).not.toContain("last-secret-value");
    }
  });

  it("lehnt ungültige Schlüsselnamen ab, ohne Werte auszugeben", () => {
    const directory = createTempDir();
    const envFile = join(directory, "invalid.env");
    writeFileSync(envFile, "BAD-KEY=super-secret-value\n");

    try {
      execFileSync(
        "python3",
        [runner, envFile, "node", "-e", "process.exit(0)"],
        { encoding: "utf8", stdio: "pipe" },
      );
      expect.fail("Ungültige Schlüsselnamen müssen abgelehnt werden");
    } catch (error) {
      const stderr = (error as { stderr?: string }).stderr ?? "";
      expect(stderr).toContain("invalid environment assignment");
      expect(stderr).not.toContain("super-secret-value");
    }
  });
});
