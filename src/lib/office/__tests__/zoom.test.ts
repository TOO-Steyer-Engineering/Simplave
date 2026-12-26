import { describe, expect, it } from "vitest";

import {
  clampOfficeZoom,
  isOfficePinchWheel,
  nextOfficeZoom,
  officeZoomFromPinch,
  officeZoomFromWheelDelta,
  OFFICE_ZOOM_MAX,
  OFFICE_ZOOM_MIN,
} from "../zoom";

describe("nextOfficeZoom", () => {
  it("begrenzt nach unten und oben", () => {
    expect(nextOfficeZoom(OFFICE_ZOOM_MIN, -1)).toBe(OFFICE_ZOOM_MIN);
    expect(nextOfficeZoom(OFFICE_ZOOM_MAX, 1)).toBe(OFFICE_ZOOM_MAX);
  });

  it("geht in 0,15-Schritten", () => {
    expect(nextOfficeZoom(1, 1)).toBe(1.15);
    expect(nextOfficeZoom(1.15, -1)).toBe(1);
  });
});

describe("clampOfficeZoom", () => {
  it("schneidet ausserhalb der Grenzen ab", () => {
    expect(clampOfficeZoom(0.1)).toBe(OFFICE_ZOOM_MIN);
    expect(clampOfficeZoom(9)).toBe(OFFICE_ZOOM_MAX);
  });
});

describe("isOfficePinchWheel", () => {
  it("erkennt Trackpad-Pinch und Ctrl/Cmd+Scroll", () => {
    expect(isOfficePinchWheel({ ctrlKey: true, metaKey: false })).toBe(true);
    expect(isOfficePinchWheel({ ctrlKey: false, metaKey: true })).toBe(true);
    expect(isOfficePinchWheel({ ctrlKey: false, metaKey: false })).toBe(false);
  });
});

describe("officeZoomFromWheelDelta", () => {
  it("vergroessert bei negativem deltaY", () => {
    expect(officeZoomFromWheelDelta(1, -80)).toBeGreaterThan(1);
  });
});

describe("officeZoomFromPinch", () => {
  it("skaliert proportional zum Fingerabstand", () => {
    expect(officeZoomFromPinch(1, 100, 150)).toBe(1.5);
  });
});
