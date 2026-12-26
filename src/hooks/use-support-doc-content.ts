"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function scrollToAnchorIn(container: HTMLElement | null, hash: string) {
  if (!hash || hash === "#" || !container) return;
  const id = hash.startsWith("#") ? hash.slice(1) : hash;
  requestAnimationFrame(() => {
    const el = container.querySelector(`#${CSS.escape(decodeURIComponent(id))}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

export function splitReadmeHeading(content: string): { title: string | null; body: string } {
  const match = content.match(/^#\s+(.+?)\r?\n([\s\S]*)$/);
  if (!match) return { title: null, body: content };
  return { title: match[1].trim(), body: match[2].replace(/^\r?\n+/, "") };
}

export function labelFromDocPath(docPath: string): string {
  const base = docPath.split("/").pop() ?? docPath;
  return base
    .replace(/\.md$/i, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function useSupportDocContent(activePath: string | null, locale: string) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [currentDoc, setCurrentDoc] = useState("");
  const pendingAnchor = useRef("");

  const loadDocument = useCallback(
    async (fullPath: string) => {
      const hashIdx = fullPath.indexOf("#");
      const pathOnly = hashIdx >= 0 ? fullPath.slice(0, hashIdx) : fullPath;
      const anchor = hashIdx >= 0 ? fullPath.slice(hashIdx) : "";
      pendingAnchor.current = anchor;

      setLoading(true);
      setError(false);
      setCurrentDoc(pathOnly);
      try {
        const res = await fetch(
          `/api/support/docs/${encodeURI(pathOnly)}?locale=${encodeURIComponent(locale)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error("not found");
        const data = (await res.json()) as { content: string };
        setContent(data.content);
      } catch {
        setError(true);
        setContent("");
      } finally {
        setLoading(false);
      }
    },
    [locale],
  );

  useEffect(() => {
    if (!activePath) {
      setContent("");
      setCurrentDoc("");
      setError(false);
      setLoading(false);
      return;
    }
    void loadDocument(activePath);
  }, [activePath, loadDocument]);

  useEffect(() => {
    if (!loading && content && pendingAnchor.current) {
      scrollToAnchorIn(bodyRef.current, pendingAnchor.current);
      pendingAnchor.current = "";
    }
  }, [loading, content]);

  return {
    bodyRef,
    content,
    loading,
    error,
    currentDoc,
    scrollToAnchor: (hash: string) => scrollToAnchorIn(bodyRef.current, hash),
  };
}
