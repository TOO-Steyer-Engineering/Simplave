"use strict";

/**
 * Shared HTTP helper for the Simplave nodes. Reads base URL and token from the
 * container ENV (injected on Simplave start) so the nodes work out of the box
 * without any manual credential entry.
 */
function getConfig() {
  const baseUrl = (process.env.EASYERP_API_BASE_URL || "").replace(/\/+$/u, "");
  const token = process.env.EASYERP_API_TOKEN || "";
  return { baseUrl, token };
}

async function easyErpApiRequest(ctx, method, endpoint, options) {
  const opts = options || {};
  const { baseUrl, token } = getConfig();
  if (!baseUrl || !token) {
    throw new Error(
      "Simplave API is not configured (EASYERP_API_BASE_URL / EASYERP_API_TOKEN missing in the n8n container).",
    );
  }
  return ctx.helpers.httpRequest({
    method,
    url: `${baseUrl}/api/automations-api${endpoint}`,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    qs: opts.qs,
    body: opts.body,
    json: true,
  });
}

async function loadTenantOptions(ctx) {
  const res = await easyErpApiRequest(ctx, "GET", "/tenants");
  const tenants = (res && res.tenants) || [];
  return tenants.map((t) => ({ name: t.name || t.id, value: t.id }));
}

async function loadProjectOptions(ctx) {
  const tenantId = ctx.getCurrentNodeParameter("tenantId");
  if (!tenantId) return [];
  const res = await easyErpApiRequest(ctx, "GET", "/projects", { qs: { tenantId } });
  const projects = (res && res.projects) || [];
  return projects.map((p) => ({
    name: [p.code, p.name].filter(Boolean).join(" – ") || p.id,
    value: p.id,
  }));
}

async function loadCustomerOptions(ctx) {
  const tenantId = ctx.getCurrentNodeParameter("tenantId");
  if (!tenantId) return [];
  const res = await easyErpApiRequest(ctx, "GET", "/customers", { qs: { tenantId, limit: 500 } });
  const customers = (res && res.customers) || [];
  return customers.map((c) => ({
    name: [c.customerNumber, c.name].filter(Boolean).join(" – ") || c.id,
    value: c.id,
  }));
}

module.exports = {
  easyErpApiRequest,
  loadTenantOptions,
  loadProjectOptions,
  loadCustomerOptions,
};
