import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const ensureScript = join(process.cwd(), "scripts/prod/ensure-livekit.sh");
const temporaryDirectories: string[] = [];
const API_KEY = "livekit-key_123";
const API_SECRET = "secret-never-print-$(touch /tmp/no)";
const WEBHOOK_URL = "https://simplave.example.com/api/livekit/webhook";

function writeExecutable(directory: string, name: string, source: string) {
  const path = join(directory, name);
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

function fakeDockerSource() {
  return `#!/usr/bin/env python3
import json, os, signal, sys
from pathlib import Path

state_path = Path(os.environ["FAKE_DOCKER_STATE"])
log_path = Path(os.environ["FAKE_DOCKER_LOG"])
fault_marker = Path(os.environ["FAKE_FAULT_MARKER"])
args = sys.argv[1:]
with log_path.open("a", encoding="utf-8") as handle:
    handle.write(json.dumps(args) + "\\n")
state = json.loads(state_path.read_text(encoding="utf-8"))
containers = state.setdefault("containers", {})

def save():
    state_path.write_text(json.dumps(state), encoding="utf-8")

def before(stage):
    if fault_marker.exists():
        return
    fault = os.environ.get("FAKE_FAULT_AT", "")
    if fault == "error-before-" + stage:
        fault_marker.write_text(stage, encoding="utf-8")
        raise SystemExit(88)
    if fault == "term-before-" + stage:
        fault_marker.write_text(stage, encoding="utf-8")
        os.kill(os.getppid(), signal.SIGTERM)
        raise SystemExit(143)

def after(stage):
    if (
        not fault_marker.exists()
        and os.environ.get("FAKE_FAULT_AT", "") == "term-after-" + stage
    ):
        fault_marker.write_text(stage, encoding="utf-8")
        os.kill(os.getppid(), signal.SIGTERM)

if args[:2] == ["image", "inspect"]:
    print("sha256:fake-livekit-image")
elif args[:2] == ["network", "inspect"]:
    raise SystemExit(0)
elif args[:2] == ["network", "create"]:
    raise SystemExit(0)
elif args and args[0] == "pull":
    print("pulled")
elif args and args[0] == "inspect":
    if args[1:2] == ["-f"]:
        template, name = args[2], args[3]
        item = containers.get(name)
        if item is None:
            raise SystemExit(1)
        if ".State.Running" in template:
            print("true" if item["running"] else "false")
        elif ".Config.Image" in template:
            print(item["image"])
        elif "Config.Labels" in template:
            print(item.get("hash", ""))
        elif ".State.Status" in template:
            print(("running" if item["running"] else "exited") + " " + str(item.get("exitCode", 0)))
        else:
            raise SystemExit(2)
    else:
        name = args[1]
        if name not in containers:
            raise SystemExit(1)
        print(json.dumps([containers[name]]))
elif args and args[0] == "rename":
    old, new = args[1], args[2]
    if old == "easyerp-livekit":
        before("rename")
    containers[new] = containers.pop(old)
    save()
    if old == "easyerp-livekit":
        after("rename")
elif args and args[0] == "stop":
    name = args[-1]
    containers[name]["running"] = False
    state["activeGeneration"] = None
    save()
elif args and args[0] == "start":
    name = args[-1]
    if name == "easyerp-livekit":
        before("start")
    containers[name]["running"] = True
    state["activeGeneration"] = containers[name]["generation"]
    save()
    if name == "easyerp-livekit":
        after("start")
elif args[:2] == ["rm", "-f"]:
    containers.pop(args[2], None)
    save()
elif args and args[0] == "create":
    before("create")
    name = args[args.index("--name") + 1]
    label = args[args.index("--label") + 1].split("=", 1)[1]
    image = args[-3]
    containers[name] = {
        "running": False,
        "image": image,
        "hash": label,
        "generation": "new",
        "exitCode": 0,
    }
    save()
    after("create")
    print("new-container-id")
else:
    raise SystemExit("unsupported fake docker call: " + repr(args))
`;
}

function runEnsure(
  options: {
    existing?: boolean;
    faultAt?: string;
    newReady?: boolean;
  } = {},
) {
  const directory = mkdtempSync(join(tmpdir(), "easyerp-livekit-ensure-"));
  temporaryDirectories.push(directory);
  const binDirectory = join(directory, "bin");
  mkdirSync(binDirectory);
  const envFile = join(directory, "easyerp.env");
  const sourceConfig = join(directory, "livekit.yaml");
  const runtimeConfig = join(directory, "livekit-runtime.yaml");
  const dockerState = join(directory, "docker-state.json");
  const dockerLog = join(directory, "docker.log");
  const faultMarker = join(directory, "fault-consumed");

  writeFileSync(
    envFile,
    [
      `LIVEKIT_API_KEY=${API_KEY}`,
      `LIVEKIT_API_SECRET='${API_SECRET}'`,
      "LIVEKIT_WS_URL=wss://rtc.simplave.example.com",
      "LIVEKIT_HEALTH_URL=http://127.0.0.1:7880/",
      "",
    ].join("\n"),
  );
  writeFileSync(
    sourceConfig,
    [
      "port: 7880",
      "rtc:",
      "  tcp_port: 7881",
      "  port_range_start: 50000",
      "  port_range_end: 50050",
      "  use_external_ip: true",
      "turn:",
      "  enabled: true",
      "  domain: turn.simplave.example.com",
      "  udp_port: 3478",
      "",
    ].join("\n"),
  );
  if (options.existing) {
    writeFileSync(runtimeConfig, "previous-stable-runtime\n", { mode: 0o600 });
  }
  writeFileSync(
    dockerState,
    JSON.stringify({
      activeGeneration: options.existing ? "old" : null,
      containers: options.existing
        ? {
            "easyerp-livekit": {
              running: true,
              image: "livekit/livekit-server:v1.8.3",
              hash: "old-hash",
              generation: "old",
              exitCode: 0,
            },
          }
        : {},
    }),
  );
  writeFileSync(dockerLog, "");

  writeExecutable(binDirectory, "docker", fakeDockerSource());
  writeExecutable(
    binDirectory,
    "mv",
    `#!/usr/bin/env bash
destination="\${@: -1}"
if [[ "$destination" == "$LIVEKIT_CONFIG_PATH" ]]; then
  if [[ -f "$FAKE_FAULT_MARKER" ]]; then
    /bin/mv "$@"
    exit 0
  fi
  case "\${FAKE_FAULT_AT:-}" in
    error-before-config)
      : > "$FAKE_FAULT_MARKER"
      exit 88
      ;;
    term-before-config)
      : > "$FAKE_FAULT_MARKER"
      kill -TERM "$PPID"
      exit 143
      ;;
  esac
fi
/bin/mv "$@"
if [[ "$destination" == "$LIVEKIT_CONFIG_PATH" && "\${FAKE_FAULT_AT:-}" == "term-after-config" ]]; then
  : > "$FAKE_FAULT_MARKER"
  kill -TERM "$PPID"
fi
`,
  );
  writeExecutable(
    binDirectory,
    "id",
    "#!/usr/bin/env bash\n[[ \"${1:-}\" == \"-u\" ]] && printf '0\\n' || /usr/bin/id \"$@\"\n",
  );
  writeExecutable(binDirectory, "sleep", "#!/usr/bin/env bash\nexit 0\n");
  writeExecutable(
    binDirectory,
    "curl",
    `#!/usr/bin/env python3
import json, os
state = json.load(open(os.environ["FAKE_DOCKER_STATE"], encoding="utf-8"))
generation = state.get("activeGeneration")
if generation == "old" or (generation == "new" and os.environ.get("FAKE_NEW_READY") == "1"):
    print("200", end="")
else:
    print("500", end="")
`,
  );

  const result = spawnSync("bash", [ensureScript], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDirectory}:${process.env.PATH ?? ""}`,
      APP_DIR: process.cwd(),
      ENV_FILE: envFile,
      LIVEKIT_SOURCE_CONFIG_PATH: sourceConfig,
      LIVEKIT_CONFIG_PATH: runtimeConfig,
      FAKE_DOCKER_STATE: dockerState,
      FAKE_DOCKER_LOG: dockerLog,
      FAKE_FAULT_AT: options.faultAt ?? "",
      FAKE_FAULT_MARKER: faultMarker,
      FAKE_NEW_READY: options.newReady === false ? "0" : "1",
    },
  });

  return {
    ...result,
    output: `${result.stdout}${result.stderr}`,
    runtimeConfig,
    runtimeContents: readFileSync(runtimeConfig, "utf8"),
    runtimeMode: statSync(runtimeConfig).mode & 0o777,
    dockerCalls: readFileSync(dockerLog, "utf8"),
    dockerState: JSON.parse(readFileSync(dockerState, "utf8")) as {
      activeGeneration: string | null;
      containers: Record<string, { running: boolean; generation: string }>;
    },
  };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("ensure-livekit.sh behavior", () => {
  it("rendert und mountet ausschließlich die geheime-freie Runtime-YAML", () => {
    const result = runEnsure();

    expect(result.status, result.output).toBe(0);
    expect(result.runtimeContents).toContain('api_key: "livekit-key_123"');
    expect(result.runtimeContents).toContain(`- "${WEBHOOK_URL}"`);
    expect(result.runtimeContents).not.toContain(API_SECRET);
    expect(result.runtimeMode).toBe(0o600);
    expect(result.dockerCalls).toContain(
      `${result.runtimeConfig}:/etc/livekit.yaml:ro`,
    );
    expect(result.output).not.toContain(API_KEY);
    expect(result.output).not.toContain(API_SECRET);
  });

  it("stellt bei Readiness-Fehler Config und laufenden Alt-Container wieder her", () => {
    const result = runEnsure({ existing: true, newReady: false });

    expect(result.status).not.toBe(0);
    expect(result.runtimeContents).toBe("previous-stable-runtime\n");
    expect(result.dockerState.activeGeneration).toBe("old");
    expect(result.dockerState.containers["easyerp-livekit"]).toMatchObject({
      running: true,
      generation: "old",
    });
    expect(Object.keys(result.dockerState.containers)).toEqual([
      "easyerp-livekit",
    ]);
    expect(result.dockerCalls).toContain('"rename", "easyerp-livekit"');
    expect(result.dockerCalls).toContain('"stop"');
    expect(result.dockerCalls).toContain('"rm", "-f", "easyerp-livekit"');
    expect(result.dockerCalls).toContain('"start", "easyerp-livekit"');
    expect(result.dockerCalls).not.toContain('"logs"');
    expect(result.output).not.toContain(API_KEY);
    expect(result.output).not.toContain(API_SECRET);
    expect(result.output).toMatch(/Status=.*ExitCode=/);
  });

  it.each([
    "error-before-rename",
    "term-before-rename",
    "term-after-rename",
    "error-before-config",
    "term-before-config",
    "term-after-config",
    "error-before-create",
    "term-before-create",
    "term-after-create",
  ])("bewahrt den Altstand bei Fault-Injection %s", (faultAt) => {
    const result = runEnsure({
      existing: true,
      faultAt,
    });

    expect(result.status).not.toBe(0);
    expect(result.runtimeContents).toBe("previous-stable-runtime\n");
    expect(result.dockerState.activeGeneration).toBe("old");
    expect(result.dockerState.containers).toEqual({
      "easyerp-livekit": expect.objectContaining({
        running: true,
        generation: "old",
      }),
    });
    expect(result.output).not.toContain(API_KEY);
    expect(result.output).not.toContain(API_SECRET);
    expect(result.dockerCalls).not.toContain('"logs"');
    if (faultAt.includes("create")) {
      expect(result.dockerCalls).toContain('["create"');
    }
  });

  it("verwendet explizite Mutationsmarker statt grobem Transaktionsflag", () => {
    const source = readFileSync(ensureScript, "utf8");

    for (const marker of [
      "CONFIG_BACKED_UP",
      "CONFIG_INSTALLED",
      "OLD_STOPPED",
      "OLD_RENAMED",
      "NEW_CREATED",
      "NEW_STARTED",
    ]) {
      expect(source).toContain(marker);
    }
    expect(source).not.toContain("TRANSACTION_ACTIVE");
  });
});
