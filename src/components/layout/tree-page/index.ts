export { TreePageMain } from "./TreePageMain";
export { TreePageHeader } from "./TreePageHeader";
export { TreePageSection, type TreePageSectionVariant } from "./TreePageSection";

/** Section-Wrapper ohne eigene Fläche: für bereits gerahmte Karten/Blöcke (P2S). */
export const treePageSectionStackClass =
  "!border-0 !bg-transparent !p-0 !shadow-none dark:!bg-transparent flex flex-col gap-4";
