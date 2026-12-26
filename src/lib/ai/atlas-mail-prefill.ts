export type AtlasComposePrefill = {
  to?: Array<{ address: string; name?: string }>;
  subject?: string;
  bodyText?: string;
};

export function atlasDialogPrefillToCompose(prefill: Record<string, string>): AtlasComposePrefill {
  const out: AtlasComposePrefill = {};
  const to = prefill.to?.trim();
  if (to) {
    out.to = [{ address: to, ...(prefill.toName?.trim() ? { name: prefill.toName.trim() } : {}) }];
  }
  if (prefill.subject?.trim()) out.subject = prefill.subject.trim();
  if (prefill.body?.trim()) out.bodyText = prefill.body.trim();
  return out;
}
