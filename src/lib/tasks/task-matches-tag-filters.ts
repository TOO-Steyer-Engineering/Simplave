export function taskMatchesTagFilters(taskTags: string[], tagFilters: string[]): boolean {
  if (tagFilters.length === 0) return true;
  return tagFilters.some((tag) => taskTags.includes(tag));
}
