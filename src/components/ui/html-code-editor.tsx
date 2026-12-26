"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { html } from "@codemirror/lang-html";
import { oneDark } from "@codemirror/theme-one-dark";
import { cn } from "@/lib/utils";

function useHtmlDarkMode(): boolean {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const update = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

type HtmlCodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  minHeight?: string;
  "aria-label"?: string;
};

export type HtmlCodeEditorHandle = {
  insertAtCursor: (text: string) => void;
};

export const HtmlCodeEditor = forwardRef<HtmlCodeEditorHandle, HtmlCodeEditorProps>(
  function HtmlCodeEditor(
    { value, onChange, disabled = false, className, minHeight = "200px", "aria-label": ariaLabel },
    ref,
  ) {
    const isDark = useHtmlDarkMode();
    const cmRef = useRef<ReactCodeMirrorRef>(null);
    const valueRef = useRef(value);
    valueRef.current = value;

    useImperativeHandle(ref, () => ({
      insertAtCursor(text: string) {
        const view = cmRef.current?.view;
        if (!view) {
          onChange(valueRef.current + text);
          return;
        }
        const { from, to } = view.state.selection.main;
        view.dispatch({
          changes: { from, to, insert: text },
          selection: { anchor: from + text.length },
        });
      },
    }));

    return (
      <div
        className={cn(
          "overflow-hidden rounded-lg border border-input bg-transparent dark:bg-input/30",
          disabled && "pointer-events-none opacity-50",
          className,
        )}
      >
        <CodeMirror
          ref={cmRef}
          value={value}
          height={minHeight}
          extensions={[html()]}
          theme={isDark ? oneDark : undefined}
          onChange={onChange}
          editable={!disabled}
          aria-label={ariaLabel}
          basicSetup={{
            lineNumbers: true,
            foldGutter: true,
            highlightActiveLine: true,
            autocompletion: true,
          }}
          className="text-xs [&_.cm-editor]:outline-none [&_.cm-focused]:outline-none [&_.cm-scroller]:font-mono [&_.cm-scroller]:leading-relaxed"
        />
      </div>
    );
  },
);
