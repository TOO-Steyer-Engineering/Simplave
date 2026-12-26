import { describe, expect, it } from "vitest";

import {
  buildOcisDockerRunCommand,
  buildOcisEnvFlags,
  DEFAULT_OCIS_OPTIONS,
} from "../docker.server";

const config = {
  externalUrl: "https://files.example",
  issuerUrl: "https://erp.example",
  audience: "web",
};

describe("DEFAULT_OCIS_OPTIONS", () => {
  it("nagelt die Version fest statt latest zu verwenden", () => {
    expect(DEFAULT_OCIS_OPTIONS.imageTag).toMatch(/^owncloud\/ocis:\d+\.\d+\.\d+$/);
    expect(DEFAULT_OCIS_OPTIONS.imageTag).not.toContain("latest");
  });
});

describe("buildOcisEnvFlags", () => {
  const flags = buildOcisEnvFlags(config).join(" ");

  it("verweist auf EasyERP als Aussteller", () => {
    expect(flags).toContain("OCIS_OIDC_ISSUER=https://erp.example");
  });

  it("schaltet den eingebauten Anbieter und die eigene Oberfläche ab", () => {
    expect(flags).toContain("OCIS_EXCLUDE_RUN_SERVICES=idp,web");
  });

  it("schreibt die Wohlbekannt-Umschreibung ein, weil der eingebaute Anbieter fehlt", () => {
    expect(flags).toContain("PROXY_OIDC_REWRITE_WELLKNOWN=true");
  });

  it("erlaubt Nutzernamen, die mit einer Ziffer beginnen", () => {
    expect(flags).toContain("GRAPH_USERNAME_MATCH=none");
  });

  it("aktiviert die automatische Anlage mit sub als stabilem Schlüssel", () => {
    expect(flags).toContain("PROXY_AUTOPROVISION_ACCOUNTS=true");
    expect(flags).toContain("PROXY_USER_OIDC_CLAIM=sub");
    expect(flags).toContain("PROXY_AUTOPROVISION_CLAIM_USERNAME=sub");
  });

  it("setzt OCIS_URL auf den internen Hostnamen, nicht auf eine öffentliche Subdomain", () => {
    expect(flags).toContain("OCIS_URL=http://easyerp-ocis:9200");
  });
});

describe("kein Host-Port", () => {
  it("veröffentlicht in der Vorgabe keinen Host-Port", () => {
    expect("publishPort" in DEFAULT_OCIS_OPTIONS).toBe(false);
  });
});

describe("buildOcisDockerRunCommand", () => {
  const baseOptions = {
    containerName: DEFAULT_OCIS_OPTIONS.containerName,
    imageTag: DEFAULT_OCIS_OPTIONS.imageTag,
    config,
  };

  it("hängt am internen Netz, bindet beide Volumes und veröffentlicht keinen Host-Port", () => {
    const command = buildOcisDockerRunCommand(baseOptions);
    expect(command).toContain("--network easyerp-net");
    expect(command).toContain("easyerp-ocis-config:/etc/ocis");
    expect(command).toContain("easyerp-ocis-data:/var/lib/ocis");
    expect(command).toContain("owncloud/ocis:8.2.0");
    expect(command).not.toContain("-p");
  });

  it("publiziert Native-Dev nur auf Loopback, niemals auf allen Interfaces", () => {
    const command = buildOcisDockerRunCommand({
      ...baseOptions,
      publishLoopbackPort: true,
    });
    expect(command).toContain("127.0.0.1:");
    expect(command).not.toContain("0.0.0.0");
  });

  it("legt den öffentlichen Issuer-Host auf das Docker-Gateway", () => {
    const command = buildOcisDockerRunCommand(baseOptions);
    expect(command).toContain("--add-host=erp.example:host-gateway");
  });
});
