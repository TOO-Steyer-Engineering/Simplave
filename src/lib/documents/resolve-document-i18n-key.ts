type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Document libs store short keys; some strings live under `common.*`. */
export function resolveDocumentI18nKey(t: Translate, key: string): string {
  if (!key) return key;
  const direct = t(key);
  if (direct !== key) return direct;
  if (!key.startsWith("common.")) {
    const underCommon = t(`common.${key}`);
    if (underCommon !== `common.${key}`) return underCommon;
  }
  return key;
}
