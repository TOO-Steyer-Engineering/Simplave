"use client";

import React from "react";

type SpeechRecognitionResultList = {
  length: number;
  [index: number]: {
    isFinal: boolean;
    0: { transcript: string };
  };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: SpeechRecognitionResultList;
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export type SpeechDictationErrorCode =
  | "not-supported"
  | "permission-denied"
  | "network"
  | "no-microphone"
  | "start-failed"
  | "unknown";

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function mapSpeechRecognitionError(error: string): SpeechDictationErrorCode {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "permission-denied";
    case "network":
      return "network";
    case "audio-capture":
      return "no-microphone";
    case "aborted":
      return "start-failed";
    default:
      return "unknown";
  }
}

export function joinBaseAndSpoken(base: string, spoken: string): string {
  if (!spoken) return base;
  if (!base) return spoken;
  const needsSpace = !base.endsWith(" ") && !spoken.startsWith(" ");
  return needsSpace ? `${base} ${spoken}` : `${base}${spoken}`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function queryMicrophonePermission(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) {
    return "unknown";
  }
  try {
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    if (status.state === "granted" || status.state === "denied" || status.state === "prompt") {
      return status.state;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

async function requestMicrophoneAccess(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return true;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) {
      track.stop();
    }
    return true;
  } catch {
    return false;
  }
}

export type UseSpeechDictationOptions = {
  lang: string;
  onTranscriptChange: (value: string) => void;
  onError?: (code: SpeechDictationErrorCode) => void;
};

export function useSpeechDictation({ lang, onTranscriptChange, onError }: UseSpeechDictationOptions) {
  const [supported, setSupported] = React.useState(false);
  const [listening, setListening] = React.useState(false);

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = React.useRef("");
  const finalTranscriptRef = React.useRef("");
  const intentionalStopRef = React.useRef(false);
  const wantListeningRef = React.useRef(false);
  const listeningRef = React.useRef(false);
  const micGrantedRef = React.useRef(false);
  const hadSessionRef = React.useRef(false);
  const startingRef = React.useRef(false);
  const stopPromiseRef = React.useRef<Promise<void> | null>(null);
  const onTranscriptChangeRef = React.useRef(onTranscriptChange);
  const onErrorRef = React.useRef(onError);

  const setListeningState = React.useCallback((next: boolean) => {
    listeningRef.current = next;
    setListening(next);
  }, []);

  React.useEffect(() => {
    onTranscriptChangeRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  React.useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  React.useEffect(() => {
    setSupported(getSpeechRecognitionConstructor() !== null);
  }, []);

  const stop = React.useCallback((): Promise<void> => {
    wantListeningRef.current = false;
    intentionalStopRef.current = true;
    setListeningState(false);

    if (stopPromiseRef.current) return stopPromiseRef.current;

    const recognition = recognitionRef.current;
    recognitionRef.current = null;

    if (!recognition) {
      intentionalStopRef.current = false;
      return Promise.resolve();
    }

    const promise = new Promise<void>((resolve) => {
      let settled = false;
      let timeoutId: number | undefined;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        recognition.onend = null;
        recognition.onerror = null;
        recognition.onresult = null;
        intentionalStopRef.current = false;
        stopPromiseRef.current = null;
        resolve();
      };

      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = finish;
      timeoutId = window.setTimeout(finish, 500);

      try {
        recognition.stop();
      } catch {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        finish();
      }
    });

    stopPromiseRef.current = promise;
    return promise;
  }, [setListeningState]);

  const start = React.useCallback(
    async (currentInput: string) => {
      if (startingRef.current || recognitionRef.current || wantListeningRef.current) return;
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        onErrorRef.current?.("not-supported");
        return;
      }

      startingRef.current = true;
      wantListeningRef.current = true;
      try {
        if (stopPromiseRef.current) await stopPromiseRef.current;
        if (!wantListeningRef.current) return;

        if (!micGrantedRef.current) {
          const permission = await queryMicrophonePermission();
          if (permission === "denied") {
            wantListeningRef.current = false;
            onErrorRef.current?.("permission-denied");
            return;
          }
          if (permission !== "granted") {
            const micGranted = await requestMicrophoneAccess();
            if (!micGranted) {
              wantListeningRef.current = false;
              onErrorRef.current?.("permission-denied");
              return;
            }
          }
          micGrantedRef.current = true;
        }

        if (!wantListeningRef.current) return;

        if (hadSessionRef.current) {
          await wait(75);
          if (!wantListeningRef.current) return;
        }

        baseTextRef.current = currentInput;
        finalTranscriptRef.current = "";
        intentionalStopRef.current = false;

        const begin = (allowRetry: boolean) => {
          const recognition = new Ctor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = lang;

          recognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const result = event.results[i];
              if (!result) continue;
              const transcript = result[0]?.transcript ?? "";
              if (result.isFinal) {
                finalTranscriptRef.current += transcript;
              } else {
                interim += transcript;
              }
            }
            onTranscriptChangeRef.current(
              joinBaseAndSpoken(baseTextRef.current, finalTranscriptRef.current + interim),
            );
          };

          recognition.onerror = (event) => {
            if (intentionalStopRef.current && event.error === "aborted") return;
            if (event.error === "aborted" || event.error === "no-speech") return;
            onErrorRef.current?.(mapSpeechRecognitionError(event.error));
            wantListeningRef.current = false;
            void stop();
          };

          recognition.onend = () => {
            if (recognitionRef.current !== recognition) return;
            recognitionRef.current = null;
            if (wantListeningRef.current && !intentionalStopRef.current && allowRetry) {
              window.setTimeout(() => {
                if (!wantListeningRef.current || recognitionRef.current) return;
                try {
                  begin(false);
                } catch {
                  wantListeningRef.current = false;
                  setListeningState(false);
                  onErrorRef.current?.("start-failed");
                }
              }, 80);
              return;
            }
            wantListeningRef.current = false;
            setListeningState(false);
            intentionalStopRef.current = false;
          };

          recognitionRef.current = recognition;
          recognition.start();
          if (recognitionRef.current === recognition) {
            setListeningState(true);
            hadSessionRef.current = true;
          }
        };

        try {
          begin(true);
        } catch {
          recognitionRef.current = null;
          wantListeningRef.current = false;
          setListeningState(false);
          intentionalStopRef.current = false;
          onErrorRef.current?.("start-failed");
        }
      } finally {
        startingRef.current = false;
      }
    },
    [lang, setListeningState, stop],
  );

  const toggle = React.useCallback(
    (currentInput: string) => {
      if (wantListeningRef.current || listeningRef.current || recognitionRef.current || startingRef.current) {
        void stop();
        return;
      }
      void start(currentInput);
    },
    [start, stop],
  );

  React.useEffect(
    () => () => {
      void stop();
    },
    [stop],
  );

  return { supported, listening, toggle, stop };
}
