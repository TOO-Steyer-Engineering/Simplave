/** Schnellleiste wie WhatsApp (Klick auf Smile-Icon neben der Bubble). */
export const CHAT_REACTION_QUICK_EMOJIS = [
  "👍",
  "❤️",
  "😂",
  "😮",
  "😢",
  "🙏",
  "🎉",
] as const;

/** Vollständiges erlaubtes Emoji-Set (DB-Check muss übereinstimmen). */
export const CHAT_REACTION_EMOJIS = [
  ...CHAT_REACTION_QUICK_EMOJIS,
  "🔥",
  "👀",
] as const;

const CHAT_REACTION_QUICK_SET = new Set<string>(CHAT_REACTION_QUICK_EMOJIS);

/** Emojis nur im „+“-Popover, nicht in der Schnellleiste. */
export const CHAT_REACTION_MORE_EMOJIS = CHAT_REACTION_EMOJIS.filter(
  (emoji) => !CHAT_REACTION_QUICK_SET.has(emoji),
);

export type ChatReactionEmoji = (typeof CHAT_REACTION_EMOJIS)[number];

export function isChatReactionEmoji(value: string): value is ChatReactionEmoji {
  return (CHAT_REACTION_EMOJIS as readonly string[]).includes(value);
}
