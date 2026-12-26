import { normalizeInventoryScanInput } from "@/lib/inventory/inventory-browse-filters";

const BARCODE_DETECTOR_FORMATS = [
  "ean_13",
  "ean_8",
  "code_128",
  "code_39",
  "code_93",
  "upc_a",
  "upc_e",
  "itf",
  "qr_code",
] as const;

type DetectedBarcodeLike = { rawValue?: string | null };
type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<DetectedBarcodeLike[]>;
};

type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

export type LiveBarcodeScanHandle = {
  stop: () => void;
  torchSupported: boolean;
  setTorch: (on: boolean) => Promise<void>;
};

function barcodeDetectorCtor(): BarcodeDetectorCtor | null {
  const ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof ctor === "function" ? ctor : null;
}

export function pickScannedBarcode(raw: string | null | undefined): string | null {
  const value = normalizeInventoryScanInput(raw ?? "");
  return value ? value : null;
}

async function createNativeDetector(): Promise<BarcodeDetectorLike | null> {
  const Detector = barcodeDetectorCtor();
  if (!Detector) return null;
  try {
    const supported =
      typeof Detector.getSupportedFormats === "function"
        ? await Detector.getSupportedFormats()
        : [...BARCODE_DETECTOR_FORMATS];
    const formats = BARCODE_DETECTOR_FORMATS.filter((format) => supported.includes(format));
    if (formats.length === 0) return new Detector();
    return new Detector({ formats });
  } catch {
    try {
      return new Detector();
    } catch {
      return null;
    }
  }
}

function videoTrack(stream: MediaStream): MediaStreamTrack | null {
  return stream.getVideoTracks()[0] ?? null;
}

function torchSupported(stream: MediaStream): boolean {
  const track = videoTrack(stream);
  if (!track) return false;
  const capabilities =
    typeof track.getCapabilities === "function"
      ? (track.getCapabilities() as { torch?: boolean })
      : {};
  return Boolean(capabilities.torch);
}

async function setTorchOnTrack(stream: MediaStream, on: boolean): Promise<void> {
  const track = videoTrack(stream);
  if (!track || typeof track.applyConstraints !== "function") return;
  await track.applyConstraints({ advanced: [{ torch: on }] } as unknown as MediaTrackConstraints);
}

/**
 * Liest Barcodes aus einem laufenden Video-Stream.
 * Native `BarcodeDetector` zuerst, sonst ZXing (iOS/Safari).
 */
export async function startLiveBarcodeScan(
  video: HTMLVideoElement,
  stream: MediaStream,
  onCode: (code: string) => void,
): Promise<LiveBarcodeScanHandle> {
  let stopped = false;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let zxingStop: (() => void) | null = null;
  let lastCode = "";
  let lastAt = 0;

  const emit = (raw: string | null | undefined) => {
    if (stopped) return;
    const code = pickScannedBarcode(raw);
    if (!code) return;
    const now = Date.now();
    if (code === lastCode && now - lastAt < 1200) return;
    lastCode = code;
    lastAt = now;
    onCode(code);
  };

  const native = await createNativeDetector();
  if (native) {
    intervalId = setInterval(() => {
      if (stopped || video.readyState < 2) return;
      void native.detect(video).then((results) => {
        emit(results.find((item) => item.rawValue)?.rawValue);
      });
    }, 220);
  } else {
    const { BrowserMultiFormatReader } = await import("@zxing/browser");
    const reader = new BrowserMultiFormatReader();
    const controls = await reader.decodeFromStream(stream, video, (result) => {
      emit(result?.getText());
    });
    zxingStop = () => controls.stop();
  }

  return {
    torchSupported: torchSupported(stream),
    setTorch: (on) => setTorchOnTrack(stream, on),
    stop: () => {
      stopped = true;
      if (intervalId) clearInterval(intervalId);
      zxingStop?.();
    },
  };
}
