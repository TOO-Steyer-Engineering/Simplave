#!/usr/bin/env python3
"""Ersetzt einen laufenden Container durch einen neuen mit anderem Image, gleicher Konfiguration.

Übernommen werden Umgebung, Netzwerke, Neustart-Regel, Port-Freigaben, Extra-Hosts und Befehl.
Startet der neue Container nicht (oder antwortet --health-url nicht), läuft der alte weiter.

  recreate-docker-container.py <container> <image> [--health-url URL]
"""
import json
import subprocess
import sys
import time
import urllib.request


def docker(*args, check=True):
    return subprocess.run(["docker", *args], check=check, capture_output=True, text=True)


def healthy(url, seconds=60):
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=3) as resp:
                if resp.status < 500:
                    return True
        except Exception:
            pass
        time.sleep(2)
    return False


def running(name, seconds=15):
    time.sleep(seconds)
    out = docker("inspect", name, "--format", "{{.State.Running}} {{.State.Restarting}}", check=False)
    return out.returncode == 0 and out.stdout.strip() == "true false"


def main():
    if len(sys.argv) < 3:
        print(__doc__, file=sys.stderr)
        return 2
    name, image = sys.argv[1], sys.argv[2]
    health_url = sys.argv[sys.argv.index("--health-url") + 1] if "--health-url" in sys.argv else None

    info = json.loads(docker("inspect", name).stdout)[0]
    cfg, host = info["Config"], info["HostConfig"]
    networks = list((info.get("NetworkSettings") or {}).get("Networks") or {})

    args = ["run", "-d", "--name", name]
    if networks:
        args += ["--network", networks[0]]
    policy = (host.get("RestartPolicy") or {}).get("Name") or ""
    if policy and policy != "no":
        args += ["--restart", policy]
    for env in cfg.get("Env") or []:
        args += ["-e", env]
    for host_entry in host.get("ExtraHosts") or []:
        args += ["--add-host", host_entry]
    for container_port, bindings in (host.get("PortBindings") or {}).items():
        for b in bindings or []:
            ip, port = b.get("HostIp") or "", b.get("HostPort") or ""
            target = container_port.split("/")[0]
            args += ["-p", f"{ip}:{port}:{target}" if ip else f"{port}:{target}"]
    args.append(image)
    args += cfg.get("Cmd") or []

    backup = f"{name}-old-{int(time.time())}"
    docker("rename", name, backup)
    docker("stop", backup, check=False)
    started = docker(*args, check=False)
    ok = started.returncode == 0
    if ok:
        for extra in networks[1:]:
            docker("network", "connect", extra, name, check=False)
        ok = running(name) and (healthy(health_url) if health_url else True)
    if not ok:
        print(f"[recreate] {name}: neuer Container startet nicht, alter läuft weiter. {started.stderr.strip()}", file=sys.stderr)
        docker("rm", "-f", name, check=False)
        docker("rename", backup, name)
        docker("start", name, check=False)
        return 1
    docker("rm", "-f", backup, check=False)
    print(f"[recreate] {name} läuft mit {image}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
