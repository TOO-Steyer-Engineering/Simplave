import { execFile } from "node:child_process";
import { promisify } from "node:util";

const defaultExecFile = promisify(execFile);

export type ReceiptScanBinaryCode = "ocr_unavailable" | "ocr_failed" | "pdf_render_failed";

export class ReceiptScanBinaryError extends Error {
  readonly code: ReceiptScanBinaryCode;
  constructor(code: ReceiptScanBinaryCode, message: string) {
    super(message);
    this.name = "ReceiptScanBinaryError";
    this.code = code;
  }
}

export type ExecFileLike = (
  file: string,
  args: readonly string[],
  options?: { timeout?: number; maxBuffer?: number },
) => Promise<{ stdout: string | Buffer; stderr: string | Buffer }>;

export function mapExecFileError(
  err: unknown,
  failedCode: Exclude<ReceiptScanBinaryCode, "ocr_unavailable">,
): ReceiptScanBinaryError {
  const nodeErr = err as NodeJS.ErrnoException & { killed?: boolean };
  if (nodeErr?.code === "ENOENT") {
    return new ReceiptScanBinaryError(
      "ocr_unavailable",
      "Tesseract oder Poppler ist auf diesem Server nicht installiert.",
    );
  }
  const detail = err instanceof Error ? err.message : String(err);
  return new ReceiptScanBinaryError(failedCode, detail.slice(0, 400));
}

export async function runReceiptScanExecFile(
  file: string,
  args: readonly string[],
  options?: { timeout?: number; maxBuffer?: number },
  execFileImpl: ExecFileLike = defaultExecFile,
): Promise<{ stdout: string; stderr: string }> {
  try {
    const result = await execFileImpl(file, args, {
      timeout: options?.timeout ?? 30_000,
      maxBuffer: options?.maxBuffer ?? 16 * 1024 * 1024,
    });
    return {
      stdout: typeof result.stdout === "string" ? result.stdout : result.stdout.toString("utf8"),
      stderr: typeof result.stderr === "string" ? result.stderr : result.stderr.toString("utf8"),
    };
  } catch (err) {
    const failedCode = file.includes("pdftoppm") ? "pdf_render_failed" : "ocr_failed";
    throw mapExecFileError(err, failedCode);
  }
}
