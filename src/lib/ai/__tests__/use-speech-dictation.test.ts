/** @vitest-environment jsdom */

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  joinBaseAndSpoken,
  mapSpeechRecognitionError,
  useSpeechDictation,
} from "@/lib/ai/use-speech-dictation";

describe("joinBaseAndSpoken", () => {
  it("returns spoken text when base is empty", () => {
    expect(joinBaseAndSpoken("", "Hallo")).toBe("Hallo");
  });

  it("returns base when spoken is empty", () => {
    expect(joinBaseAndSpoken("Hallo", "")).toBe("Hallo");
  });

  it("inserts a space between base and spoken", () => {
    expect(joinBaseAndSpoken("Hallo", "Welt")).toBe("Hallo Welt");
  });

  it("keeps an existing trailing space", () => {
    expect(joinBaseAndSpoken("Hallo ", "Welt")).toBe("Hallo Welt");
  });
});

describe("mapSpeechRecognitionError", () => {
  it("maps permission errors", () => {
    expect(mapSpeechRecognitionError("not-allowed")).toBe("permission-denied");
    expect(mapSpeechRecognitionError("service-not-allowed")).toBe("permission-denied");
  });

  it("maps network and microphone errors", () => {
    expect(mapSpeechRecognitionError("network")).toBe("network");
    expect(mapSpeechRecognitionError("audio-capture")).toBe("no-microphone");
  });
});

type RecognitionEvent = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: { isFinal: boolean; 0: { transcript: string } };
  };
};

class MockSpeechRecognition {
  continuous = false;
  interimResults = false;
  lang = "";
  onresult: ((event: RecognitionEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn(this.handleStart.bind(this));
  stop = vi.fn(this.handleStop.bind(this));
  abort = vi.fn(this.handleStop.bind(this));

  private handleStart() {
    // Chrome/Safari: getUserMedia takes exclusive mic access. After the first
    // SpeechRecognition session, a second getUserMedia + track.stop() leaves
    // the next recognition dead: start() succeeds, then onend fires immediately.
    if (getUserMedia.mock.calls.length > 1) {
      this.onend?.();
    }
  }

  private handleStop() {
    this.onend?.();
  }
}

const instances: MockSpeechRecognition[] = [];
let getUserMedia: ReturnType<typeof vi.fn>;
let OriginalSpeechRecognition: unknown;

function emitFinal(recognition: MockSpeechRecognition, transcript: string) {
  recognition.onresult?.({
    resultIndex: 0,
    results: {
      length: 1,
      0: { isFinal: true, 0: { transcript } },
    },
  });
}

beforeEach(() => {
  instances.length = 0;
  OriginalSpeechRecognition = (
    window as Window & { webkitSpeechRecognition?: unknown }
  ).webkitSpeechRecognition;

  getUserMedia = vi.fn(async () => ({
    getTracks: () => [{ stop: vi.fn() }],
  }));

  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia },
  });

  class TrackingSpeechRecognition extends MockSpeechRecognition {
    constructor() {
      super();
      instances.push(this);
    }
  }

  Object.defineProperty(window, "webkitSpeechRecognition", {
    configurable: true,
    writable: true,
    value: TrackingSpeechRecognition,
  });
});

afterEach(() => {
  Object.defineProperty(window, "webkitSpeechRecognition", {
    configurable: true,
    writable: true,
    value: OriginalSpeechRecognition,
  });
});

describe("useSpeechDictation restart", () => {
  it("schreibt nach Stoppen und erneutem Start weiter", async () => {
    const onTranscriptChange = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ lang: "de-DE", onTranscriptChange }),
    );

    await act(async () => {
      result.current.toggle("");
    });
    await waitFor(() => expect(result.current.listening).toBe(true));
    expect(instances).toHaveLength(1);

    act(() => {
      emitFinal(instances[0]!, "Hallo");
    });
    expect(onTranscriptChange).toHaveBeenCalledWith("Hallo");

    await act(async () => {
      result.current.toggle("Hallo");
    });
    await waitFor(() => expect(result.current.listening).toBe(false));

    await act(async () => {
      result.current.toggle("Hallo");
    });
    await waitFor(() => expect(result.current.listening).toBe(true));

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(instances).toHaveLength(2);
    expect(instances[1]!.start).toHaveBeenCalled();

    act(() => {
      emitFinal(instances[1]!, "Welt");
    });
    expect(onTranscriptChange).toHaveBeenCalledWith("Hallo Welt");
  });

  it("setzt listening sofort zurück, auch wenn onend ausbleibt", async () => {
    const { result } = renderHook(() =>
      useSpeechDictation({ lang: "de-DE", onTranscriptChange: vi.fn() }),
    );

    await act(async () => {
      result.current.toggle("");
    });
    await waitFor(() => expect(result.current.listening).toBe(true));

    instances[0]!.stop = vi.fn();
    instances[0]!.abort = vi.fn();

    await act(async () => {
      void result.current.stop();
    });

    expect(result.current.listening).toBe(false);
  });
});
