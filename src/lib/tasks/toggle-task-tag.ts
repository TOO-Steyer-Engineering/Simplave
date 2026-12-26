export function toggleTaskTag(tags: string[], tag: string): string[] {
  const trimmed = tag.trim();
  if (!trimmed) return tags;
  const key = trimmed.toLowerCase();
  const exists = tags.some((entry) => entry.toLowerCase() === key);
  if (exists) return tags.filter((entry) => entry.toLowerCase() !== key);
  return [...tags, trimmed];
}
