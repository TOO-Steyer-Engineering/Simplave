export type TimesheetFingerprintLine = {
  workDate: string;
  projectId: string | null;
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
  netHours: number;
  note: string;
};

function sortKey(line: TimesheetFingerprintLine): string {
  return `${line.workDate}|${line.projectId ?? ""}|${line.startedAt}`;
}

async function sha256Hex(payload: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(payload),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function fingerprintCustomerMonth(
  lines: TimesheetFingerprintLine[],
): Promise<string> {
  const canonical = [...lines]
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    .map((line) => ({ ...line }));
  return sha256Hex(JSON.stringify(canonical));
}

export function isTimesheetDirty(signedFingerprint: string | null, liveFingerprint: string): boolean {
  if (signedFingerprint == null) return false;
  return signedFingerprint !== liveFingerprint;
}
