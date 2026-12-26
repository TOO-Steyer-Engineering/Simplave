"use client";

import * as React from "react";

export type ListTableLayoutContextValue = {
  /** Sichtbare Breite der Scroll-Hülle (für Fill-/Scroll-Entscheidung). */
  containerWidth: number;
  /** Wird von der colgroup gemeldet → AppTable setzt damit die Tabellenbreite. */
  setTableWidth: (width: number) => void;
};

export const ListTableLayoutContext = React.createContext<ListTableLayoutContextValue>({
  containerWidth: 0,
  setTableWidth: () => {},
});

export function useListTableContainer() {
  const ctx = React.useContext(ListTableLayoutContext);
  return { containerWidth: ctx.containerWidth, setTableWidth: ctx.setTableWidth };
}
