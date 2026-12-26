"use client";

import { toggleTaskTag } from "@/lib/tasks/toggle-task-tag";

type Props = {
  suggestions: string[];
  value: string[];
  onChange: (tags: string[]) => void;
};

export function TaskTagFilterPanel({ suggestions, value, onChange }: Props) {
  return (
    <div className="space-y-1">
      {suggestions.map((tag) => {
        const checked = value.some((entry) => entry.toLowerCase() === tag.toLowerCase());
        return (
          <label key={tag} className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              className="size-4 rounded border border-input"
              checked={checked}
              onChange={() => onChange(toggleTaskTag(value, tag))}
            />
            {tag}
          </label>
        );
      })}
    </div>
  );
}
