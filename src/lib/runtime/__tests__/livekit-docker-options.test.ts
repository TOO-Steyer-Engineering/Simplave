import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { LIVEKIT_PRODUCTION_PROVISIONER } from "../docker.server";

describe("LiveKit production provisioning boundary", () => {
  it("verweist ausschließlich auf ensure-livekit.sh", () => {
    expect(LIVEKIT_PRODUCTION_PROVISIONER).toBe(
      "scripts/prod/ensure-livekit.sh",
    );
  });

  it("enthält keinen zweiten TS-Docker-Create-Pfad oder statischen Config-Mount", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/runtime/docker.server.ts"),
      "utf8",
    );

    expect(source).not.toContain("buildLivekitDockerRunCommand");
    expect(source).not.toContain("startLivekitContainer");
    expect(source).not.toContain("/opt/easyerp/infra/livekit/livekit.yaml");
    expect(source).not.toMatch(/docker run -d[\s\S]{0,500}livekit/iu);
    expect(source).toContain("waitForLivekitReady");
  });
});
