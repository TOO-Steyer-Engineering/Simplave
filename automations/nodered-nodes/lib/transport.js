"use strict";

/**
 * Shared HTTP helper for the EasyERP Node-RED nodes. Reads base URL and token
 * from the container ENV (injected on EasyERP start) so the nodes work out of
 * the box without any manual credential entry — same model as the previous
 * n8n node package.
 */
function getConfig() {
  const baseUrl = (process.env.EASYERP_API_BASE_URL || "").replace(/\/+$/u, "");
  const token = process.env.EASYERP_API_TOKEN || "";
  return { baseUrl, token };
}

async function easyErpApiRequest(method, endpoint, options) {
  const opts = options || {};
  const { baseUrl, token } = getConfig();
  if (!baseUrl || !token) {
    throw new Error(
      "EasyERP API is not configured (EASYERP_API_BASE_URL / EASYERP_API_TOKEN missing in the Node-RED container).",
    );
  }

  const url = new URL(`${baseUrl}/api/automations-api${endpoint}`);
  if (opts.qs) {
    for (const [key, value] of Object.entries(opts.qs)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: AbortSignal.timeout(opts.timeoutMs || 15000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`EasyERP API ${method} ${endpoint} -> HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

/** Startet einen Lauf-Eintrag; Fehler dürfen den Flow nicht blockieren. */
async function startRun(params) {
  try {
    const res = await easyErpApiRequest("POST", "/runs", { body: params, timeoutMs: 8000 });
    return (res && res.runId) || null;
  } catch {
    return null;
  }
}

/** Schließt einen Lauf ab (success/error); best effort. */
async function finishRun(runId, status, errorMessage) {
  if (!runId) return;
  try {
    await easyErpApiRequest("PATCH", `/runs/${runId}`, {
      body: { status, errorMessage },
      timeoutMs: 8000,
    });
  } catch {
    // best effort
  }
}

module.exports = { easyErpApiRequest, startRun, finishRun };
