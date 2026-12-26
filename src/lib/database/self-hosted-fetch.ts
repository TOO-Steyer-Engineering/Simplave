const REST_PREFIX = "/api/database/rest/v1/";
const AUTH_PREFIX = "/api/database/auth/v1/";
const STORAGE_PREFIX = "/api/database/storage/v1/";
const LEGACY_REST_PREFIX = "/api/supabase/rest/v1/";
const LEGACY_AUTH_PREFIX = "/api/supabase/auth/v1/";
const LEGACY_STORAGE_PREFIX = "/api/supabase/storage/v1/";

export type SelfHostedRouting = {
  gotrueUrl: string;
  postgrestUrl: string;
  storageUrl: string;
};

export function rewriteSelfHostedProxyUrl(
  requestUrl: URL,
  routing: SelfHostedRouting,
): string | null {
  const path = requestUrl.pathname;
  const search = requestUrl.search;

  const mappings: Array<{ prefix: string; base: string }> = [
    { prefix: REST_PREFIX, base: routing.postgrestUrl },
    { prefix: AUTH_PREFIX, base: routing.gotrueUrl },
    { prefix: STORAGE_PREFIX, base: routing.storageUrl },
    { prefix: LEGACY_REST_PREFIX, base: routing.postgrestUrl },
    { prefix: LEGACY_AUTH_PREFIX, base: routing.gotrueUrl },
    { prefix: LEGACY_STORAGE_PREFIX, base: routing.storageUrl },
  ];

  for (const { prefix, base } of mappings) {
    if (!path.includes(prefix)) continue;
    const suffix = path.slice(path.indexOf(prefix) + prefix.length);
    return `${base.replace(/\/+$/u, "")}/${suffix}${search}`;
  }

  return null;
}

export function createSelfHostedDirectFetch(
  routing: SelfHostedRouting,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const requestUrl = new URL(
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url,
    );
    const target = rewriteSelfHostedProxyUrl(requestUrl, routing);
    if (!target) {
      return baseFetch(input, init);
    }
    return baseFetch(target, init);
  };
}
