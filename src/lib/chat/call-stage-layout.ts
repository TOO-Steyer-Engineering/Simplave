import { CHAT_CALL_MAX_JOINED } from "@/lib/chat/chat-call-state";

export function gridLayoutForCount(count: number): { columns: number; rows: number } {
  if (!Number.isInteger(count) || count < 1 || count > CHAT_CALL_MAX_JOINED) {
    throw new RangeError(`Unsupported tile count: ${count}`);
  }

  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  return { columns, rows };
}

type SortableTile = {
  userId: string;
  isLocal: boolean;
  isScreenShare: boolean;
  isSpeaking: boolean;
};

function tileSortKey(tile: SortableTile): [number, number, string] {
  if (tile.isScreenShare) {
    return [0, 0, tile.userId];
  }

  if (tile.isLocal) {
    return [2, tile.isSpeaking ? 0 : 1, tile.userId];
  }

  return [1, tile.isSpeaking ? 0 : 1, tile.userId];
}

export function sortTilesForDisplay<T extends SortableTile>(tiles: T[]): T[] {
  return [...tiles].sort((left, right) => {
    const leftKey = tileSortKey(left);
    const rightKey = tileSortKey(right);

    for (let index = 0; index < leftKey.length; index += 1) {
      if (leftKey[index] === rightKey[index]) continue;
      return leftKey[index] < rightKey[index] ? -1 : 1;
    }

    return 0;
  });
}
