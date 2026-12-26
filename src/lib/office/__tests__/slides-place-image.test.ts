import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { imageExtension, placeInsertedImage } from "../slides-place-image";

describe("placeInsertedImage", () => {
  it("skaliert proportional auf höchstens die halbe Folie und zentriert", () => {
    // 1920×1080 auf 1280×720: Hälfte ist 640×360, also Maßstab 1/3.
    expect(placeInsertedImage({ width: 1920, height: 1080 }, { widthPx: 1280, heightPx: 720 })).toEqual({
      xPx: 320,
      yPx: 180,
      wPx: 640,
      hPx: 360,
    });
  });

  it("vergrößert kleine Bilder auf die halbe Folienhöhe, wie der Desktop", () => {
    // 100×100 auf 1280×720: begrenzend ist die halbe Höhe (360).
    expect(placeInsertedImage({ width: 100, height: 100 }, { widthPx: 1280, heightPx: 720 })).toEqual({
      xPx: 460,
      yPx: 180,
      wPx: 360,
      hPx: 360,
    });
  });
});

describe("imageExtension", () => {
  it("nimmt die Dateiendung, die GenOffice in der pptx erwartet", () => {
    expect(imageExtension("Foto.PNG", "image/png")).toBe("png");
    expect(imageExtension("scan.jpeg", "image/jpeg")).toBe("jpeg");
    expect(imageExtension("clip.webp")).toBe("webp");
  });

  it("fällt ohne Endung auf den MIME-Typ zurück", () => {
    expect(imageExtension("ohne-endung", "image/png")).toBe("png");
    expect(imageExtension("ohne-endung")).toBe("jpg");
  });
});

describe("GenOffice-Folienbrücke", () => {
  const bridge = readFileSync(
    join(process.cwd(), "scripts/genoffice/bridge.js"),
    "utf8",
  );

  it("fängt Bild einfügen im Browser ab statt den gesperrten Dateidialog auf dem Server", () => {
    // Der Renderer ruft slidesApi.insertImage; ohne eigene Behandlung geht das
    // an slides:insert-image, und der Dienst antwortet mit 500.
    expect(bridge).toMatch(/insertImage:\s*function/);
    expect(bridge).toContain("slides:add-image-bytes");
    expect(bridge).toContain('pickLocalFile("image/');
  });
});
