"use client";
import { Textarea } from "@/components/ui/textarea";

import { useState } from "react";

export type DocumentCommentComposerLabels = {
  placeholder: string;
  submit: string;
  mentionHint: string;
};

type Props = {
  labels: DocumentCommentComposerLabels;
  mentionSuggestions?: Array<{ role: string; label: string }>;
  onSubmit?: (bodyText: string) => void;
};

export function DocumentCommentComposer({ labels, mentionSuggestions, onSubmit }: Props) {
  const [text, setText] = useState("");

  const handleSubmit = () => {
    if (!text.trim()) return;
    onSubmit?.(text.trim());
    setText("");
  };

  return (
    <div className="rounded-lg border bg-card p-3 space-y-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={labels.placeholder}
        className="w-full border rounded p-2 text-xs min-h-[60px] resize-y bg-background"
      />
      {mentionSuggestions && mentionSuggestions.length > 0 && (
        <p className="text-[10px] text-muted-foreground">
          {labels.mentionHint}: {mentionSuggestions.map((s) => `@${s.role}`).join(", ")}
        </p>
      )}
      <button
        onClick={handleSubmit}
        disabled={!text.trim()}
        className="px-3 py-1 text-xs rounded-lg border bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {labels.submit}
      </button>
    </div>
  );
}
