/** Maximale Anzahl strukturierter Filter im Browse-Header-Popover. */
export const MAX_LIST_BROWSE_HEADER_FILTERS = 3;

export function takeListBrowseHeaderFilters<T>(fields: readonly T[]): T[] {
  return fields.slice(0, MAX_LIST_BROWSE_HEADER_FILTERS);
}
