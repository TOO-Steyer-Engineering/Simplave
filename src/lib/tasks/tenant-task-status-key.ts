const MAX_KEY_LEN = 40;

export function statusKeyFromLabel(label: string, existingKeys: readonly string[]): string {
  const taken = new Set(existingKeys);
  let base = label
    .trim()
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .replaceAll(/[^a-z0-9]+/g, "_")
    .replaceAll(/^_+|_+$/g, "");
  if (!base) base = "status";
  if (!/^[a-z]/.test(base)) base = `status_${base}`;
  base = base.slice(0, MAX_KEY_LEN);
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n += 1) {
    const suffix = `_${n}`;
    const next = `${base.slice(0, MAX_KEY_LEN - suffix.length)}${suffix}`;
    if (!taken.has(next)) return next;
  }
  return `${base.slice(0, 36)}_${Date.now().toString(36).slice(-3)}`;
}
