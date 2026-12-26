import "server-only";

export type LivekitRuntimeConfig = {
  apiKey: string;
  apiSecret: string;
  wsUrl: string;
  healthUrl: string;
};

const EXPECTED_LIVEKIT_HEALTH_URL = "http://127.0.0.1:7880/";

function readTrimmedEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

/** wss://<host>[:443] ohne Pfad, Query oder Zugangsdaten (Host kommt aus der Installation). */
function isValidWsUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === "wss:"
    && Boolean(parsed.hostname)
    && (parsed.port === "" || parsed.port === "443")
    && (parsed.pathname === "" || parsed.pathname === "/")
    && !parsed.search
    && !parsed.hash
    && !parsed.username
    && !parsed.password
    && (url === `wss://${parsed.host}` || url === `wss://${parsed.hostname}:443`)
  );
}

function isValidHealthUrl(url: string): boolean {
  return url === EXPECTED_LIVEKIT_HEALTH_URL;
}

export function readLivekitRuntimeConfig(): LivekitRuntimeConfig | null {
  const apiKey = readTrimmedEnv("LIVEKIT_API_KEY");
  const apiSecret = readTrimmedEnv("LIVEKIT_API_SECRET");
  const wsUrl = readTrimmedEnv("LIVEKIT_WS_URL");
  const healthUrl = readTrimmedEnv("LIVEKIT_HEALTH_URL");

  if (!apiKey || !apiSecret || !wsUrl || !healthUrl) {
    return null;
  }

  if (!isValidWsUrl(wsUrl) || !isValidHealthUrl(healthUrl)) {
    return null;
  }

  return {
    apiKey,
    apiSecret,
    wsUrl,
    healthUrl,
  };
}

export function assertLivekitConfigured(): LivekitRuntimeConfig {
  const config = readLivekitRuntimeConfig();
  if (!config) {
    throw new Error("livekit_unconfigured");
  }
  return config;
}

export function isLivekitEnvComplete(): boolean {
  return readLivekitRuntimeConfig() !== null;
}
