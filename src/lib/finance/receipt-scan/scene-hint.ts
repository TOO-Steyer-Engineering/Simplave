export type ReceiptSceneKind =
  | "receipt"
  | "finger"
  | "hand"
  | "man"
  | "woman"
  | "diverse"
  | "selfie_man"
  | "selfie_woman"
  | "selfie_diverse"
  | "group"
  | "screenshot"
  | "keyboard"
  | "blank"
  | "other"
  /** @deprecated Legacy — wird zu diverse/selfie_diverse gemappt */
  | "person"
  /** @deprecated Legacy */
  | "selfie";

export const RECEIPT_SCENE_HINT_VARIANTS: Partial<Record<ReceiptSceneKind, number>> = {
  man: 3,
  woman: 3,
  diverse: 3,
  selfie_man: 3,
  selfie_woman: 3,
  selfie_diverse: 3,
  group: 2,
  finger: 2,
  hand: 2,
  screenshot: 2,
  keyboard: 2,
  blank: 2,
  other: 3,
  person: 3,
  selfie: 3,
};

export const SCENE_HINT_KINDS = new Set<ReceiptSceneKind>([
  "finger",
  "hand",
  "man",
  "woman",
  "diverse",
  "selfie_man",
  "selfie_woman",
  "selfie_diverse",
  "group",
  "screenshot",
  "keyboard",
  "blank",
  "other",
  "person",
  "selfie",
]);

const SCENE_HINTS_PREFIX = "finance.receiptScan.sceneHints";

export function normalizeLegacyScene(scene: ReceiptSceneKind): ReceiptSceneKind {
  if (scene === "person") return "diverse";
  if (scene === "selfie") return "selfie_diverse";
  return scene;
}

export function parseSceneFromError(errorMessage: string | null): ReceiptSceneKind | null {
  if (!errorMessage) return null;
  const match = errorMessage.match(/\|scene=([a-z_]+)/);
  const raw = match?.[1] as ReceiptSceneKind | undefined;
  if (!raw) return null;
  return normalizeLegacyScene(raw);
}

function sceneHintVariantIndex(scanId: string, scene: ReceiptSceneKind): number {
  let hash = 0;
  for (const ch of `${scanId}:${scene}`) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return hash;
}

/** Stabile Zufallsvariante pro Scan — gleicher Scan, gleicher Spruch. */
export function resolveSceneHintText(
  scene: ReceiptSceneKind,
  scanId: string,
  t: (key: string) => string,
): string {
  const normalized = normalizeLegacyScene(scene);
  if (normalized === "receipt") return "";

  const count = RECEIPT_SCENE_HINT_VARIANTS[normalized] ?? 1;
  const preferred = sceneHintVariantIndex(scanId, normalized) % count;

  for (let offset = 0; offset < count; offset++) {
    const idx = (preferred + offset) % count;
    const key =
      normalized === "other"
        ? `${SCENE_HINTS_PREFIX}.unrecognized_${idx}`
        : `${SCENE_HINTS_PREFIX}.${normalized}_${idx}`;
    const text = t(key);
    if (text !== key) return text;
  }

  const fallbackKey =
    normalized === "other"
      ? `${SCENE_HINTS_PREFIX}.unrecognized`
      : `${SCENE_HINTS_PREFIX}.${normalized}`;
  const fallback = t(fallbackKey);
  return fallback !== fallbackKey ? fallback : "";
}
