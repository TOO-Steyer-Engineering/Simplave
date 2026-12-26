import type {
  GlobalSearchEntityKind,
  GlobalSearchGroup,
} from "@/lib/search/global-search-kinds";

export type GlobalSearchResponse = {
  ok: boolean;
  groups: GlobalSearchGroup[];
  allowedKinds?: GlobalSearchEntityKind[];
};

async function readSearchJson(res: Response): Promise<GlobalSearchResponse> {
  if (!res.ok) return { ok: false, groups: [] };
  try {
    const body = (await res.json()) as Partial<GlobalSearchResponse>;
    const allowedKinds = Array.isArray(body.allowedKinds)
      ? (body.allowedKinds as GlobalSearchEntityKind[])
      : undefined;
    return {
      ok: body.ok === true,
      groups: Array.isArray(body.groups) ? (body.groups as GlobalSearchGroup[]) : [],
      ...(allowedKinds ? { allowedKinds } : {}),
    };
  } catch {
    return { ok: false, groups: [] };
  }
}

export async function fetchGlobalSearch(
  query: string,
  kinds?: readonly GlobalSearchEntityKind[],
  signal?: AbortSignal,
  projectId?: string | null,
): Promise<GlobalSearchResponse> {
  const params = new URLSearchParams();
  params.set("q", query);
  if (kinds && kinds.length > 0) params.set("kinds", kinds.join(","));
  if (projectId) params.set("projectId", projectId);
  const res = await fetch(`/api/search/global?${params.toString()}`, {
    method: "GET",
    credentials: "same-origin",
    signal,
  });
  return readSearchJson(res);
}

export async function fetchGlobalSearchSuggestions(
  kinds?: readonly GlobalSearchEntityKind[],
  signal?: AbortSignal,
  projectId?: string | null,
): Promise<GlobalSearchResponse> {
  const params = new URLSearchParams();
  if (kinds && kinds.length > 0) params.set("kinds", kinds.join(","));
  if (projectId) params.set("projectId", projectId);
  const qs = params.toString();
  const res = await fetch(`/api/search/suggestions${qs ? `?${qs}` : ""}`, {
    method: "GET",
    credentials: "same-origin",
    signal,
  });
  return readSearchJson(res);
}
