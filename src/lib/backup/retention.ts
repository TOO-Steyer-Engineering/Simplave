export type RetentionRule = {
  /** Anzahl vorzuhaltender Stände. 0 = unbegrenzt. */
  keepCount: number;
  /** Höchstalter in Tagen. 0 = unbegrenzt. */
  keepDays: number;
};

export type RetentionCandidate = {
  id: string;
  createdAt: Date;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Ermittelt die Stände, die wegfallen dürfen.
 *
 * Anzahl und Höchstalter sind zwei unabhängige Grenzen — jede darf für sich
 * löschen. Der jüngste Stand bleibt in jedem Fall erhalten, sonst stünde die
 * Installation nach längerem Stillstand ohne jede Sicherung da.
 */
export function selectExpired(
  candidates: RetentionCandidate[],
  rule: RetentionRule,
  now: Date,
): RetentionCandidate[] {
  if (candidates.length <= 1) return [];

  const sortedByNewest = [...candidates].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  const newest = sortedByNewest[0];

  return sortedByNewest.filter((candidate, index) => {
    if (candidate.id === newest.id) return false;

    const exceededByCount = rule.keepCount > 0 && index >= rule.keepCount;
    const exceededByAge =
      rule.keepDays > 0 &&
      now.getTime() - candidate.createdAt.getTime() > rule.keepDays * MS_PER_DAY;

    return exceededByCount || exceededByAge;
  });
}
