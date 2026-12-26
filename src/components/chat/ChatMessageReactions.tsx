"use client";

import { useState } from "react";
import { Plus, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BubbleReactions } from "@/components/ui/bubble";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CHAT_REACTION_EMOJIS,
  CHAT_REACTION_MORE_EMOJIS,
  CHAT_REACTION_QUICK_EMOJIS,
} from "@/lib/chat/chat-reactions";
import type { ChatMessageReaction } from "@/lib/chat/chat-types";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

const REACTION_CHIP_CLASS =
  "size-7 shrink-0 rounded-full border-transparent bg-transparent p-0 text-lg leading-none hover:bg-[color-mix(in_srgb,var(--shell-muted-bg)_82%,var(--shell-text-primary)_10%)] active:scale-95";

const REACTION_IN_CLUSTER_CLASS =
  "inline-flex h-6 shrink-0 items-center gap-0.5 rounded-[5px] border-transparent bg-transparent px-1 text-foreground shadow-none hover:bg-[color-mix(in_srgb,var(--shell-muted-bg)_70%,var(--shell-text-primary)_8%)]";

const REACTION_PICKER_CLASS =
  "flex h-auto w-max max-w-none shrink-0 flex-row flex-nowrap items-center gap-0.5 rounded-full border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-1.5 py-1 shadow-md";

const REACTION_TRIGGER_CLASS = cn(
  "absolute top-1/2 z-20 size-8 -translate-y-1/2 rounded-full border border-[var(--shell-border-subtle)] bg-background text-muted-foreground shadow-sm",
  "opacity-70 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:opacity-0",
  "[@media(hover:hover)]:group-hover/message:pointer-events-auto [@media(hover:hover)]:group-hover/message:opacity-100",
  "focus-visible:pointer-events-auto focus-visible:opacity-100",
  "data-popup-open:pointer-events-auto data-popup-open:opacity-100",
  "group-data-[align=end]/bubble:right-full group-data-[align=end]/bubble:mr-1.5",
  "group-data-[align=start]/bubble:left-full group-data-[align=start]/bubble:ml-1.5",
);

type Props = {
  messageId: string;
  reactions: ChatMessageReaction[];
  isGroupChat: boolean;
  onToggle: (messageId: string, emoji: string) => void;
};

export function ChatMessageReactions({
  messageId,
  reactions,
  isGroupChat,
  onToggle,
}: Props) {
  const t = useT();
  const [pickerOpen, setPickerOpen] = useState(false);
  const reactionMap = new Map(reactions.map((reaction) => [reaction.emoji, reaction]));
  const visibleReactions = CHAT_REACTION_EMOJIS.filter((emoji) => reactionMap.has(emoji));

  const react = (emoji: string) => {
    onToggle(messageId, emoji);
    setPickerOpen(false);
  };

  return (
    <>
      {visibleReactions.length > 0 ? (
        <BubbleReactions
          role="img"
          aria-label={t("dashboard.internalChat.reactionsLabel")}
        >
          {visibleReactions.map((emoji) => {
            const reaction = reactionMap.get(emoji);
            if (!reaction) return null;
            return (
              <Button
                key={emoji}
                type="button"
                variant="ghost"
                size="icon-xs"
                className={REACTION_IN_CLUSTER_CLASS}
                aria-label={t("dashboard.internalChat.reactAria").replace("{emoji}", emoji)}
                data-testid={`internal-chat-reaction-${messageId}-${emoji}`}
                onClick={() => onToggle(messageId, emoji)}
              >
                <span aria-hidden>{emoji}</span>
                {(isGroupChat ? reaction.count > 0 : reaction.count > 1) ? (
                  <span className="text-[10px] font-medium tabular-nums">{reaction.count}</span>
                ) : null}
              </Button>
            );
          })}
        </BubbleReactions>
      ) : null}
      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={REACTION_TRIGGER_CLASS}
              aria-label={t("dashboard.internalChat.addReactionAria")}
              data-testid={`internal-chat-react-trigger-${messageId}`}
            />
          }
        >
          <Smile className="size-4" aria-hidden />
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="center"
          className={cn(REACTION_PICKER_CLASS, "w-max min-w-max p-0")}
          data-testid={`internal-chat-reaction-picker-${messageId}`}
        >
          {CHAT_REACTION_QUICK_EMOJIS.map((emoji) => (
            <Button
              key={`add-${emoji}`}
              type="button"
              variant="ghost"
              size="icon-xs"
              className={REACTION_CHIP_CLASS}
              aria-label={t("dashboard.internalChat.reactAria").replace("{emoji}", emoji)}
              data-testid={`internal-chat-react-add-${messageId}-${emoji}`}
              onClick={() => react(emoji)}
            >
              <span aria-hidden>{emoji}</span>
            </Button>
          ))}
          {CHAT_REACTION_MORE_EMOJIS.length > 0 ? (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="size-7 shrink-0 rounded-full bg-muted text-muted-foreground hover:bg-muted/80"
                    aria-label={t("dashboard.internalChat.moreReactionsAria")}
                    data-testid={`internal-chat-react-more-${messageId}`}
                  />
                }
              >
                <Plus className="size-4" aria-hidden />
              </PopoverTrigger>
              <PopoverContent side="top" align="end" className="w-auto p-2">
                <div className="flex flex-wrap gap-1">
                  {CHAT_REACTION_MORE_EMOJIS.map((emoji) => (
                    <Button
                      key={`more-${emoji}`}
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className={REACTION_CHIP_CLASS}
                      aria-label={t("dashboard.internalChat.reactAria").replace("{emoji}", emoji)}
                      data-testid={`internal-chat-react-more-${messageId}-${emoji}`}
                      onClick={() => react(emoji)}
                    >
                      <span aria-hidden>{emoji}</span>
                    </Button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          ) : null}
        </PopoverContent>
      </Popover>
    </>
  );
}
