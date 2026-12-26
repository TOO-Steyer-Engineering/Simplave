/** Gold-Fill für Primär-Kennzeichnung (Bank, Rechtsträger). */
export function primaryStarClassName(isPrimary: boolean): string {
  return isPrimary ? "size-4 fill-yellow-400 text-yellow-600" : "size-4";
}
