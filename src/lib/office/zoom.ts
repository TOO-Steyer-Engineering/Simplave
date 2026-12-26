/** Gemeinsame Zoom-Stufen fuer Office-Vorschauen (PDF, Word, Excel). */

export const OFFICE_ZOOM_MIN = 0.5;
export const OFFICE_ZOOM_MAX = 2.4;
export const OFFICE_ZOOM_STEP = 0.15;

export function clampOfficeZoom(value: number): number {
  return Math.min(OFFICE_ZOOM_MAX, Math.max(OFFICE_ZOOM_MIN, Number(value.toFixed(2))));
}

export function nextOfficeZoom(current: number, direction: 1 | -1): number {
  return clampOfficeZoom(current + direction * OFFICE_ZOOM_STEP);
}

/** Trackpad-Pinch kommt als Wheel mit ctrlKey (Chrome/Safari), Cmd/Ctrl+Scroll ebenso. */
export function isOfficePinchWheel(event: { ctrlKey: boolean; metaKey: boolean }): boolean {
  return event.ctrlKey || event.metaKey;
}

export function officeZoomFromWheelDelta(current: number, deltaY: number): number {
  return clampOfficeZoom(current * Math.exp(-deltaY * 0.0015));
}

export function officeZoomFromPinch(startScale: number, startDist: number, dist: number): number {
  return clampOfficeZoom(startScale * (dist / Math.max(startDist, 1)));
}
