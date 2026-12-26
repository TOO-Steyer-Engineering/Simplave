import { exec, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execAsync = promisify(exec);

export type DistroFamily = "debian" | "rhel" | "suse" | "arch" | "alpine" | "other";

export type PlatformInfo = {
  os: "linux" | "darwin" | "win32" | "other";
  distroId: string | null;
  distroFamily: DistroFamily | null;
  distroVersion: string | null;
  prettyName: string | null;
  arch: string;
  isRoot: boolean;
  hasSudo: boolean;
  hasCurl: boolean;
  hasWget: boolean;
  hasApt: boolean;
  hasDnf: boolean;
  hasYum: boolean;
  hasSystemctl: boolean;
  canAutoInstall: boolean;
  autoInstallReason: string | null;
};

export type InstallPhase =
  | "idle"
  | "checking_platform"
  | "downloading"
  | "running_installer"
  | "starting_service"
  | "post_install"
  | "verifying"
  | "completed"
  | "error";

export type InstallStatus = {
  phase: InstallPhase;
  message: string;
  log: string[];
  startedAt: string | null;
  updatedAt: string;
  finishedAt: string | null;
  error: string | null;
};

const INSTALL_STATUS_PATH = path.join(
  process.cwd(),
  "data",
  "docker-install-status.json",
);

function nowIso() {
  return new Date().toISOString();
}

async function commandExists(cmd: string): Promise<boolean> {
  try {
    await execAsync(`command -v ${cmd}`, { timeout: 3000, shell: "/bin/sh" });
    return true;
  } catch {
    return false;
  }
}

async function readOsRelease(): Promise<Record<string, string>> {
  const candidates = ["/etc/os-release", "/usr/lib/os-release"];
  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const raw = await readFile(filePath, "utf8");
      const out: Record<string, string> = {};
      for (const line of raw.split("\n")) {
        const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
        if (!match) continue;
        const value = match[2].replace(/^"|"$/g, "").replace(/^'|'$/g, "");
        out[match[1]] = value;
      }
      return out;
    } catch {
      continue;
    }
  }
  return {};
}

function familyFromDistroId(id: string | null): DistroFamily | null {
  if (!id) return null;
  const lower = id.toLowerCase();
  if (
    ["ubuntu", "debian", "raspbian", "linuxmint", "pop", "elementary", "kali", "deepin"].includes(
      lower,
    )
  ) {
    return "debian";
  }
  if (["rhel", "centos", "fedora", "rocky", "almalinux", "amzn", "ol"].includes(lower)) {
    return "rhel";
  }
  if (["opensuse-leap", "opensuse-tumbleweed", "sles", "suse"].some((k) => lower.includes(k))) {
    return "suse";
  }
  if (["arch", "manjaro", "endeavouros"].includes(lower)) {
    return "arch";
  }
  if (lower === "alpine") return "alpine";
  return "other";
}

export async function detectPlatform(): Promise<PlatformInfo> {
  const platformId = os.platform();
  const osKind: PlatformInfo["os"] =
    platformId === "linux"
      ? "linux"
      : platformId === "darwin"
        ? "darwin"
        : platformId === "win32"
          ? "win32"
          : "other";

  const arch = os.arch();
  const isRoot = typeof process.getuid === "function" ? process.getuid() === 0 : false;

  let distroId: string | null = null;
  let distroVersion: string | null = null;
  let prettyName: string | null = null;
  let family: DistroFamily | null = null;

  if (osKind === "linux") {
    const release = await readOsRelease();
    distroId = (release.ID ?? null)?.toLowerCase() ?? null;
    distroVersion = release.VERSION_ID ?? release.VERSION ?? null;
    prettyName = release.PRETTY_NAME ?? null;
    family = familyFromDistroId(distroId);
  } else if (osKind === "darwin") {
    prettyName = "macOS";
  } else if (osKind === "win32") {
    prettyName = "Windows";
  }

  const [hasCurl, hasWget, hasApt, hasDnf, hasYum, hasSystemctl, hasSudo] = await Promise.all([
    commandExists("curl"),
    commandExists("wget"),
    commandExists("apt-get"),
    commandExists("dnf"),
    commandExists("yum"),
    commandExists("systemctl"),
    isRoot ? Promise.resolve(true) : checkPasswordlessSudo(),
  ]);

  let canAutoInstall = false;
  let autoInstallReason: string | null = null;

  if (osKind !== "linux") {
    autoInstallReason =
      osKind === "darwin"
        ? "macOS benötigt Docker Desktop — die automatische Installation ist nicht möglich."
        : osKind === "win32"
          ? "Windows benötigt Docker Desktop — die automatische Installation ist nicht möglich."
          : "Dieses Betriebssystem wird nicht für die automatische Installation unterstützt.";
  } else if (!family || (family !== "debian" && family !== "rhel")) {
    autoInstallReason = `Auto-Install ist auf dieser Distribution (${prettyName ?? distroId ?? "unbekannt"}) noch nicht unterstützt. Bitte folge der manuellen Anleitung.`;
  } else if (!hasCurl && !hasWget) {
    autoInstallReason = "Weder 'curl' noch 'wget' ist installiert. Beide werden für den Auto-Installer benötigt.";
  } else if (!isRoot && !hasSudo) {
    autoInstallReason = "Auto-Install benötigt Root-Rechte oder passwortloses sudo. Bitte starte die App mit ausreichenden Rechten oder konfiguriere sudoers.";
  } else {
    canAutoInstall = true;
  }

  return {
    os: osKind,
    distroId,
    distroFamily: family,
    distroVersion,
    prettyName,
    arch,
    isRoot,
    hasSudo,
    hasCurl,
    hasWget,
    hasApt,
    hasDnf,
    hasYum,
    hasSystemctl,
    canAutoInstall,
    autoInstallReason,
  };
}

async function checkPasswordlessSudo(): Promise<boolean> {
  try {
    await execAsync("sudo -n true", { timeout: 4000 });
    return true;
  } catch {
    return false;
  }
}

async function readInstallStatus(): Promise<InstallStatus | null> {
  if (!existsSync(INSTALL_STATUS_PATH)) return null;
  try {
    const raw = await readFile(INSTALL_STATUS_PATH, "utf8");
    return JSON.parse(raw) as InstallStatus;
  } catch {
    return null;
  }
}

async function writeInstallStatus(status: InstallStatus) {
  await mkdir(path.dirname(INSTALL_STATUS_PATH), { recursive: true });
  await writeFile(INSTALL_STATUS_PATH, JSON.stringify(status, null, 2), "utf8");
}

export async function getInstallStatus(): Promise<InstallStatus> {
  const status = await readInstallStatus();
  if (status) return status;
  return {
    phase: "idle",
    message: "Bereit.",
    log: [],
    startedAt: null,
    updatedAt: nowIso(),
    finishedAt: null,
    error: null,
  };
}

async function updateInstallStatus(patch: Partial<InstallStatus> & { logLine?: string }) {
  const current = (await readInstallStatus()) ?? {
    phase: "idle" as InstallPhase,
    message: "",
    log: [] as string[],
    startedAt: null as string | null,
    updatedAt: nowIso(),
    finishedAt: null as string | null,
    error: null as string | null,
  };

  const next: InstallStatus = {
    phase: patch.phase ?? current.phase,
    message: patch.message ?? current.message,
    log: patch.logLine ? [...current.log, patch.logLine] : (patch.log ?? current.log),
    startedAt: patch.startedAt ?? current.startedAt,
    updatedAt: nowIso(),
    finishedAt: patch.finishedAt ?? current.finishedAt,
    error: patch.error ?? current.error,
  };

  await writeInstallStatus(next);
  return next;
}

function streamCommand(command: string, args: string[], onLine: (line: string) => void) {
  return new Promise<{ exitCode: number; stderr: string }>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderrBuf = "";

    const handle = (chunk: Buffer | string) => {
      const text = chunk.toString();
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.replace(/\s+$/g, "");
        if (trimmed.length > 0) onLine(trimmed);
      }
    };

    child.stdout?.on("data", handle);
    child.stderr?.on("data", (chunk) => {
      stderrBuf += chunk.toString();
      handle(chunk);
    });

    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ exitCode: code ?? -1, stderr: stderrBuf });
    });
  });
}

function buildSudoArgs(isRoot: boolean, args: string[]): { cmd: string; args: string[] } {
  if (isRoot) {
    return { cmd: args[0], args: args.slice(1) };
  }
  return { cmd: "sudo", args: ["-n", ...args] };
}

export type InstallDockerResult =
  | { status: "success"; status_log: string[]; verified: boolean }
  | { status: "error"; status_log: string[]; error: string };

export async function installDockerAuto(): Promise<InstallDockerResult> {
  const platform = await detectPlatform();
  const startedAt = nowIso();

  await writeInstallStatus({
    phase: "checking_platform",
    message: "Plattform wird erkannt …",
    log: [`Plattform: ${platform.prettyName ?? "unbekannt"} (${platform.arch})`],
    startedAt,
    updatedAt: startedAt,
    finishedAt: null,
    error: null,
  });

  if (!platform.canAutoInstall) {
    const error = platform.autoInstallReason ?? "Auto-Install nicht möglich.";
    await updateInstallStatus({
      phase: "error",
      message: error,
      error,
      finishedAt: nowIso(),
    });
    return { status: "error", status_log: [error], error };
  }

  const tmpScript = "/tmp/easyerp-get-docker.sh";

  try {
    await updateInstallStatus({
      phase: "downloading",
      message: "Docker-Installer wird heruntergeladen …",
      logLine: `Lade https://get.docker.com nach ${tmpScript} …`,
    });

    if (platform.hasCurl) {
      await execAsync(`curl -fsSL https://get.docker.com -o ${tmpScript}`, { timeout: 60000 });
    } else if (platform.hasWget) {
      await execAsync(`wget -qO ${tmpScript} https://get.docker.com`, { timeout: 60000 });
    } else {
      throw new Error("Weder curl noch wget ist verfügbar.");
    }

    await updateInstallStatus({
      phase: "running_installer",
      message: "Docker wird installiert (das kann einige Minuten dauern) …",
      logLine: "Starte get.docker.com Installer …",
    });

    const installCmd = buildSudoArgs(platform.isRoot, ["sh", tmpScript]);
    const installResult = await streamCommand(installCmd.cmd, installCmd.args, (line) => {
      void updateInstallStatus({ logLine: line });
    });

    if (installResult.exitCode !== 0) {
      throw new Error(
        `get.docker.com Installer ist mit Exit-Code ${installResult.exitCode} fehlgeschlagen. ${installResult.stderr.slice(0, 500)}`,
      );
    }

    if (platform.hasSystemctl) {
      await updateInstallStatus({
        phase: "starting_service",
        message: "Docker-Service wird aktiviert …",
        logLine: "systemctl enable --now docker",
      });
      const enableCmd = buildSudoArgs(platform.isRoot, [
        "systemctl",
        "enable",
        "--now",
        "docker",
      ]);
      await execAsync(`${enableCmd.cmd} ${enableCmd.args.join(" ")}`, { timeout: 30000 }).catch(
        (error) => {
          void updateInstallStatus({
            logLine: `Warnung: systemctl enable docker fehlgeschlagen (${error instanceof Error ? error.message : String(error)})`,
          });
        },
      );
    }

    const currentUser = process.env.USER ?? process.env.LOGNAME ?? null;
    if (!platform.isRoot && currentUser && currentUser !== "root") {
      await updateInstallStatus({
        phase: "post_install",
        message: `Benutzer ${currentUser} wird zur Gruppe 'docker' hinzugefügt …`,
        logLine: `usermod -aG docker ${currentUser}`,
      });
      const groupCmd = buildSudoArgs(platform.isRoot, [
        "usermod",
        "-aG",
        "docker",
        currentUser,
      ]);
      await execAsync(`${groupCmd.cmd} ${groupCmd.args.join(" ")}`, { timeout: 10000 }).catch(
        (error) => {
          void updateInstallStatus({
            logLine: `Warnung: usermod fehlgeschlagen (${error instanceof Error ? error.message : String(error)})`,
          });
        },
      );
    }

    await updateInstallStatus({
      phase: "verifying",
      message: "Installation wird verifiziert …",
      logLine: "docker --version",
    });

    let verified = false;
    try {
      const { stdout } = await execAsync("docker --version", { timeout: 5000 });
      await updateInstallStatus({ logLine: stdout.trim() });
      verified = true;
    } catch (error) {
      await updateInstallStatus({
        logLine: `Verifikation fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`,
      });
    }

    const finishedAt = nowIso();
    await updateInstallStatus({
      phase: "completed",
      message: verified
        ? "Docker wurde erfolgreich installiert."
        : "Installation abgeschlossen, aber die Verifikation ist fehlgeschlagen. Bitte prüfe manuell.",
      finishedAt,
    });

    const final = await getInstallStatus();
    return { status: "success", status_log: final.log, verified };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await updateInstallStatus({
      phase: "error",
      message,
      error: message,
      finishedAt: nowIso(),
      logLine: message,
    });
    const final = await getInstallStatus();
    return { status: "error", status_log: final.log, error: message };
  }
}

export type ManualInstructions = {
  steps: { title: string; command: string }[];
  docsUrl: string;
};

export function buildManualInstructions(platform: PlatformInfo): ManualInstructions {
  if (platform.os === "darwin") {
    return {
      docsUrl: "https://docs.docker.com/desktop/install/mac-install/",
      steps: [
        {
          title: "Docker Desktop für Mac herunterladen",
          command: "open https://www.docker.com/products/docker-desktop/",
        },
        {
          title: "DMG installieren und Docker starten",
          command: "open -a Docker",
        },
      ],
    };
  }

  if (platform.os === "win32") {
    return {
      docsUrl: "https://docs.docker.com/desktop/install/windows-install/",
      steps: [
        {
          title: "Docker Desktop für Windows herunterladen",
          command: "start https://www.docker.com/products/docker-desktop/",
        },
        {
          title: "Installer ausführen (WSL2 wird empfohlen)",
          command: "Docker Desktop Installer.exe",
        },
      ],
    };
  }

  if (platform.distroFamily === "debian") {
    return {
      docsUrl: "https://docs.docker.com/engine/install/ubuntu/",
      steps: [
        {
          title: "Paketquellen aktualisieren",
          command: "sudo apt-get update",
        },
        {
          title: "Docker via offizielles Convenience-Script installieren",
          command: "curl -fsSL https://get.docker.com | sudo sh",
        },
        {
          title: "Docker-Dienst aktivieren und starten",
          command: "sudo systemctl enable --now docker",
        },
        {
          title: "Aktuellen Benutzer zur Docker-Gruppe hinzufügen (Login neu starten)",
          command: "sudo usermod -aG docker $USER",
        },
      ],
    };
  }

  if (platform.distroFamily === "rhel") {
    return {
      docsUrl: "https://docs.docker.com/engine/install/centos/",
      steps: [
        {
          title: "Docker via offizielles Convenience-Script installieren",
          command: "curl -fsSL https://get.docker.com | sudo sh",
        },
        {
          title: "Docker-Dienst aktivieren und starten",
          command: "sudo systemctl enable --now docker",
        },
        {
          title: "Aktuellen Benutzer zur Docker-Gruppe hinzufügen",
          command: "sudo usermod -aG docker $USER",
        },
      ],
    };
  }

  return {
    docsUrl: "https://docs.docker.com/engine/install/",
    steps: [
      {
        title: "Docker Engine via offizielles Convenience-Script installieren",
        command: "curl -fsSL https://get.docker.com | sudo sh",
      },
      {
        title: "Docker-Dienst starten",
        command: "sudo systemctl start docker || sudo service docker start",
      },
    ],
  };
}
