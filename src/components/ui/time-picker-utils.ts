const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTime(value: string | undefined): { hour: number; minute: number } | null {
  if (!value || !TIME_RE.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return { hour, minute };
}

export function toTimeString(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
