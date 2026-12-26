export type BuildStamp = {
  sha: string | null;
  short: string | null;
  ref: string | null;
  builtAt: string | null;
};

export const EMPTY_BUILD_STAMP: BuildStamp = {
  sha: null,
  short: null,
  ref: null,
  builtAt: null,
};

export function parseBuildStamp(raw: string): BuildStamp {
  const data = JSON.parse(raw) as Partial<BuildStamp>;
  const sha = typeof data.sha === "string" && data.sha.length > 0 ? data.sha : null;
  const ref = typeof data.ref === "string" && data.ref.length > 0 ? data.ref : null;
  const builtAt = typeof data.builtAt === "string" && data.builtAt.length > 0 ? data.builtAt : null;
  return {
    sha,
    short: sha ? sha.slice(0, 8) : null,
    ref,
    builtAt,
  };
}
