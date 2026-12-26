const remembered = new Set<string>();

function key(sourceType: string, sourceId: string): string {
  return `${sourceType}:${sourceId}`;
}

export function rememberToastSource(sourceType: string, sourceId: string): void {
  if (!sourceType || !sourceId) return;
  remembered.add(key(sourceType, sourceId));
}

export function wasToastSourceRemembered(sourceType: string, sourceId: string): boolean {
  if (!sourceType || !sourceId) return false;
  return remembered.has(key(sourceType, sourceId));
}

export function forgetToastSources(): void {
  remembered.clear();
}
