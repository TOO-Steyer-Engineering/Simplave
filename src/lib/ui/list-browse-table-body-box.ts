export type BrowseTableBodyBox = {
  height: number | "auto";
  maxHeight: number;
  overflowY: "auto" | "hidden";
};

/**
 * Browse-Tabellenkörper: Höhe nur festziehen, wenn vertikal gescrollt werden muss.
 * Sonst `height: auto`, damit eine horizontale Scrollbar unten nicht eine zweite
 * vertikale Scrollbar erzeugt (Höhe würde sonst die H-Scrollbar „auffressen“).
 */
export function computeBrowseTableBodyBox(input: {
  slotHeight: number;
  headerHeight: number;
  bodyContentHeight: number;
  fillAvailable: boolean;
}): BrowseTableBodyBox {
  const maxHeight = Math.max(0, input.slotHeight - input.headerHeight);
  if (maxHeight <= 0) {
    return { height: "auto", maxHeight: 0, overflowY: "hidden" };
  }
  if (input.fillAvailable) {
    return { height: maxHeight, maxHeight, overflowY: "auto" };
  }
  if (input.bodyContentHeight > maxHeight) {
    return { height: maxHeight, maxHeight, overflowY: "auto" };
  }
  return { height: "auto", maxHeight, overflowY: "hidden" };
}
