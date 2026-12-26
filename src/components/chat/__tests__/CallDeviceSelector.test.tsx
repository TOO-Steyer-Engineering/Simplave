/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CallDeviceSelector } from "../CallDeviceSelector";
import {
  defaultMockDevices,
  mockCallStartT,
} from "./call-start-test-helpers";

vi.mock("@/i18n/useT", () => ({
  useT: () => mockCallStartT,
}));

const microphones = defaultMockDevices().filter((device) => device.kind === "audioinput");
const cameras = defaultMockDevices().filter((device) => device.kind === "videoinput");

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
});

describe("CallDeviceSelector", () => {
  it("nutzt das projektübliche Select-Verhalten für Wertänderungen", async () => {
    const onValueChange = vi.fn();

    render(
      <Select
        value={null}
        items={[{ value: "mic-2", label: "Mikrofon 2" }]}
        onValueChange={onValueChange}
      >
        <SelectTrigger aria-label="Mikrofon">
          <SelectValue placeholder="Mikrofon" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="mic-2">Mikrofon 2</SelectItem>
        </SelectContent>
      </Select>,
    );

    fireEvent.click(screen.getByRole("combobox", { name: "Mikrofon" }));
    fireEvent.click(await screen.findByRole("option", { name: "Mikrofon 2" }));

    expect(onValueChange.mock.calls[0]?.[0]).toBe("mic-2");
  });

  it("rendert Mikrofon- und Kamera-Auswahl mit Labels", () => {
    render(
      <CallDeviceSelector
        microphones={microphones}
        cameras={cameras}
        microphoneDeviceId="mic-1"
        cameraDeviceId="cam-1"
        videoEnabled
        onMicrophoneChange={vi.fn()}
        onCameraChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Mikrofon" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Kamera" })).toBeTruthy();
    expect(screen.getByText("Built-in Microphone")).toBeTruthy();
    expect(screen.getByText("Built-in Camera")).toBeTruthy();
  });

  it("nutzt übersetzbare Fallback-Labels ohne Gerätenamen", () => {
    render(
      <CallDeviceSelector
        microphones={microphones}
        cameras={cameras}
        microphoneDeviceId="mic-2"
        cameraDeviceId="cam-2"
        videoEnabled
        onMicrophoneChange={vi.fn()}
        onCameraChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Mikrofon 2")).toBeTruthy();
    expect(screen.getByText("Kamera 2")).toBeTruthy();
  });

  it("deaktiviert die Kamera-Auswahl ohne Video-Modus", () => {
    render(
      <CallDeviceSelector
        microphones={microphones}
        cameras={cameras}
        microphoneDeviceId="mic-1"
        cameraDeviceId={null}
        videoEnabled={false}
        onMicrophoneChange={vi.fn()}
        onCameraChange={vi.fn()}
      />,
    );

    expect((screen.getByRole("combobox", { name: "Kamera" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("zeigt Ladezustand und deaktiviert die Auswahl", () => {
    render(
      <CallDeviceSelector
        microphones={microphones}
        cameras={cameras}
        microphoneDeviceId="mic-1"
        cameraDeviceId="cam-1"
        videoEnabled
        loading
        onMicrophoneChange={vi.fn()}
        onCameraChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Geräte werden geladen …")).toBeTruthy();
    expect((screen.getByRole("combobox", { name: "Mikrofon" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole("combobox", { name: "Kamera" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

});
