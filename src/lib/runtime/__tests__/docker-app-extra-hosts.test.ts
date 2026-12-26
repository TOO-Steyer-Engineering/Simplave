import { describe, expect, it } from "vitest";

import { dockerPublicAppExtraHosts } from "../docker-app-extra-hosts";

describe("dockerPublicAppExtraHosts", () => {
  it("mappt den oeffentlichen Hostnamen auf host-gateway, damit Container Caddy erreichen", () => {
    expect(dockerPublicAppExtraHosts("https://simplave.example.com")).toEqual([
      "--add-host=host.docker.internal:host-gateway",
      "--add-host=simplave.example.com:host-gateway",
    ]);
  });

  it("laesst Loopback und ungueltige URLs ohne Domain-Mapping", () => {
    expect(dockerPublicAppExtraHosts("http://127.0.0.1:3500")).toEqual([
      "--add-host=host.docker.internal:host-gateway",
    ]);
    expect(dockerPublicAppExtraHosts("")).toEqual([
      "--add-host=host.docker.internal:host-gateway",
    ]);
  });
});
