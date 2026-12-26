type PendingSlot = {
  prefill: Record<string, string>;
  expiresAt: number;
};

const slots = new Map<string, PendingSlot>();
const DEFAULT_TTL_MS = 2500;

function stashSlot(
  key: string,
  prefill: Record<string, string>,
  now: number,
  ttlMs: number,
): void {
  slots.set(key, { prefill: { ...prefill }, expiresAt: now + ttlMs });
}

function peekSlot(key: string, now: number): Record<string, string> | null {
  const pending = slots.get(key);
  if (!pending || now > pending.expiresAt) {
    slots.delete(key);
    return null;
  }
  return pending.prefill;
}

export function stashAtlasCreatePrefill(
  prefill: Record<string, string>,
  now = Date.now(),
  ttlMs = DEFAULT_TTL_MS,
): void {
  stashSlot("create", prefill, now, ttlMs);
}

export function peekAtlasCreatePrefill(now = Date.now()): Record<string, string> | null {
  return peekSlot("create", now);
}

export function clearAtlasCreatePrefill(): void {
  slots.delete("create");
}

export function stashAtlasScanOpen(now = Date.now(), ttlMs = DEFAULT_TTL_MS): void {
  stashSlot("scan", {}, now, ttlMs);
}

export function peekAtlasScanOpen(now = Date.now()): boolean {
  return peekSlot("scan", now) !== null;
}

export function clearAtlasScanOpen(): void {
  slots.delete("scan");
}
