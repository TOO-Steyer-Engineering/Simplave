"use client";

import { useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useT } from "@/i18n/useT";
import { appToast } from "@/lib/ui/app-toast";
import { normalizeTaskTags } from "@/lib/tasks/tenant-task-tags";
import { toggleTaskTag } from "@/lib/tasks/toggle-task-tag";

function keepInputFocus(event: MouseEvent) {
  event.preventDefault();
}

export function TaskTagsEditor({
  value,
  suggestions,
  disabled,
  onChange,
}: {
  value: string[];
  suggestions: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}) {
  const t = useT();
  const [search, setSearch] = useState("");
  const query = search.trim();
  const queryKey = query.toLowerCase();

  const options = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const tag of [...value, ...suggestions]) {
      const trimmed = tag.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(trimmed);
    }
    return list;
  }, [suggestions, value]);

  const visibleOptions = useMemo(() => {
    if (!queryKey) return options;
    return options.filter((tag) => tag.toLowerCase().includes(queryKey));
  }, [options, queryKey]);

  const selectedKeys = useMemo(
    () => new Set(value.map((tag) => tag.toLowerCase())),
    [value],
  );

  function commit(next: string[]) {
    const normalized = normalizeTaskTags(next);
    if (!normalized.ok) {
      appToast.error(
        t(
          normalized.error === "tag_too_long"
            ? "dashboard.tasks.errors.tagTooLong"
            : "dashboard.tasks.errors.tagLimit",
        ),
      );
      return;
    }
    onChange(normalized.tags);
  }

  function toggle(tag: string) {
    commit(toggleTaskTag(value, tag));
  }

  function createFromSearch() {
    if (!query) return;
    if (!value.some((tag) => tag.toLowerCase() === queryKey)) {
      commit([...value, query]);
    }
    setSearch("");
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    if (!query) return;
    event.preventDefault();
    createFromSearch();
  }

  if (disabled) {
    if (value.length === 0) return <span className="text-muted-foreground">—</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {value.map((tag) => (
          <Badge key={tag} variant="secondary" className="text-[0.65rem]">
            {tag}
          </Badge>
        ))}
      </div>
    );
  }

  const canCreate =
    query.length > 0 && !options.some((tag) => tag.toLowerCase() === queryKey);

  return (
    <div className="flex min-w-[12rem] flex-col gap-2">
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {value.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-0.5 pr-0.5 text-[0.65rem]">
              {tag}
              <button
                type="button"
                className="inline-flex size-4 items-center justify-center rounded-full hover:bg-foreground/10"
                aria-label={t("dashboard.tasks.removeTag")}
                onMouseDown={keepInputFocus}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  toggle(tag);
                }}
              >
                <X className="size-3" aria-hidden />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
      <Command shouldFilter={false} className="rounded-[5px] border border-border bg-transparent p-0">
        <CommandInput
          value={search}
          onValueChange={setSearch}
          onKeyDown={handleSearchKeyDown}
          placeholder={t("dashboard.tasks.tagsSearch")}
        />
        <CommandList>
          {visibleOptions.length === 0 && !canCreate ? (
            <CommandEmpty>{t("dashboard.tasks.tagsSearch")}</CommandEmpty>
          ) : null}
          <CommandGroup>
            {visibleOptions.map((tag) => {
              const checked = selectedKeys.has(tag.toLowerCase());
              return (
                <CommandItem
                  key={tag}
                  value={tag}
                  data-checked={checked ? "true" : undefined}
                  onMouseDown={keepInputFocus}
                  onSelect={() => {
                    toggle(tag);
                  }}
                >
                  {tag}
                </CommandItem>
              );
            })}
            {canCreate ? (
              <CommandItem
                value={`__create__${query}`}
                onMouseDown={keepInputFocus}
                onSelect={createFromSearch}
              >
                {t("dashboard.tasks.tagsCreate", { name: query })}
              </CommandItem>
            ) : null}
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  );
}
