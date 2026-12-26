import { afterEach, describe, expect, it, vi } from "vitest";

import {
  isAppRunningInDocker,
  isManagedOllamaBaseUrl,
  OLLAMA_MANAGED_CONFIG_URL,
  resolveOllamaBaseUrl,
} from "@/lib/ai/resolve-ollama-base-url";

describe("resolve-ollama-base-url", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("erkennt verwaltete Standard-Endpunkte", () => {
    expect(isManagedOllamaBaseUrl(null)).toBe(true);
    expect(isManagedOllamaBaseUrl(OLLAMA_MANAGED_CONFIG_URL)).toBe(true);
    expect(isManagedOllamaBaseUrl("http://ai:11434")).toBe(true);
    expect(isManagedOllamaBaseUrl("http://127.0.0.1:11434")).toBe(true);
    expect(isManagedOllamaBaseUrl("http://192.168.1.50:11434")).toBe(false);
    expect(isManagedOllamaBaseUrl("http://ai:8080")).toBe(false);
  });

  it("nutzt Loopback, wenn die App auf dem Host laeuft", () => {
    vi.stubEnv("EASYERP_IN_DOCKER", "0");
    expect(resolveOllamaBaseUrl("http://ai:11434")).toBe("http://127.0.0.1:11434");
  });

  it("nutzt internen DNS, wenn die App in Docker laeuft", () => {
    vi.stubEnv("EASYERP_IN_DOCKER", "1");
    expect(resolveOllamaBaseUrl("managed://ollama")).toBe("http://ai:11434");
  });

  it("laesst benutzerdefinierte URLs unveraendert", () => {
    vi.stubEnv("EASYERP_IN_DOCKER", "0");
    expect(resolveOllamaBaseUrl("http://10.0.0.5:11434")).toBe("http://10.0.0.5:11434");
  });

  it("isAppRunningInDocker respektiert EASYERP_IN_DOCKER", () => {
    vi.stubEnv("EASYERP_IN_DOCKER", "1");
    expect(isAppRunningInDocker()).toBe(true);
    vi.stubEnv("EASYERP_IN_DOCKER", "0");
    expect(isAppRunningInDocker()).toBe(false);
  });
});
