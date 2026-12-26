export function holdingTenantsCovered(memberTenantSets: string[][], roomTenantIds: string[]): boolean {
  if (memberTenantSets.length === 0) return false;
  const intersection = memberTenantSets
    .map((set) => new Set(set))
    .reduce((acc, set) => new Set([...acc].filter((id) => set.has(id))));
  return roomTenantIds.every((id) => intersection.has(id));
}
