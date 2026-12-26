const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Menschenlesbare Größenangabe. Wird vom Ziel und von der Oberfläche genutzt. */
export function formatBytes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";

  let number = Math.max(0, value);
  let index = 0;
  while (number >= 1024 && index < UNITS.length - 1) {
    number /= 1024;
    index += 1;
  }

  return `${number.toFixed(1)} ${UNITS[index]}`;
}
