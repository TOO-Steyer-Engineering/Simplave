"use client";

import React, { createContext, useContext, useEffect, useMemo } from "react";
import { interpolateMessage } from "./interpolate";
import de from "./messages/de";

export type MessageNode =
  | string
  | number
  | boolean
  | null
  | { [key: string]: MessageNode };

export type Messages = { [key: string]: MessageNode };

type I18nCtx = {
  locale: string;
  messages: Messages;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nCtx | null>(null);

function getByPath(obj: Messages, key: string): MessageNode | undefined {
  const parts = key.split(".");
  let cur: MessageNode = obj;
  for (const [index, p] of parts.entries()) {
    if (cur && typeof cur === "object") {
      const remaining = parts.slice(index).join(".");
      if (remaining in cur) {
        return (cur as { [key: string]: MessageNode })[remaining];
      }
    }
    if (cur && typeof cur === "object" && p in cur) {
      cur = (cur as { [key: string]: MessageNode })[p];
      continue;
    }
    return undefined;
  }
  return cur;
}

export function I18nProvider(props: {
  locale: string;
  messages?: Messages;
  children: React.ReactNode;
}) {
  const messages = props.messages ?? (de as Messages);
  const value = useMemo<I18nCtx>(() => {
    const t = (key: string, vars?: Record<string, string | number>) => {
      const val = getByPath(messages, key);
      if (typeof val !== "string") return key;
      return interpolateMessage(val, vars);
    };

    return { locale: props.locale, messages, t };
  }, [props.locale, messages]);

  // Screenreader sprechen die UI in der aktiven Sprache aus (WCAG 3.1.1).
  useEffect(() => {
    if (props.locale) document.documentElement.lang = props.locale;
  }, [props.locale]);

  return <I18nContext.Provider value={value}>{props.children}</I18nContext.Provider>;
}

/** Für Basiskomponenten, die auch ohne Provider (Tests, Setup) rendern. */
export function useOptionalT(): ((key: string, fallback: string) => string) {
  const ctx = useContext(I18nContext);
  return (key, fallback) => {
    if (!ctx) return fallback;
    const value = ctx.t(key);
    return value === key ? fallback : value;
  };
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
