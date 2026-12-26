export function choosePdfExtractionMode(text: string | null | undefined): "text" | "render" {
  return (text?.trim().length ?? 0) >= 20 ? "text" : "render";
}
