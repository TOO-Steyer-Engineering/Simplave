/** Geteilte Grainient-Parameter für Auth- und Configure-Installer-Oberflächen. */
export const INSTALLER_GRAINIENT_PROPS = {
  /** Dezenter Blau-Grau-Akzent (kein Weiß) */
  color1: "#2f4568",
  /** Sattes Dunkelblau */
  color2: "#0a1638",
  /** Tiefe Blau-Schwarz-Basis */
  color3: "#020610",
  timeSpeed: 0.45,
  colorBalance: -0.26,
  warpStrength: 1.85,
  warpFrequency: 5.8,
  warpSpeed: 2,
  warpAmplitude: 50,
  blendAngle: 0,
  blendSoftness: 0.04,
  rotationAmount: 500,
  noiseScale: 2,
  grainAmount: 0.08,
  grainScale: 2,
  grainAnimated: false,
  contrast: 1.22,
  gamma: 1,
  saturation: 1.05,
  centerX: 0,
  centerY: 0,
  zoom: 0.9,
} as const;

/** Fallback-Hintergrundfarbe (dunkle Basis) während WebGL lädt. */
export const INSTALLER_SURFACE_BASE = INSTALLER_GRAINIENT_PROPS.color3;
