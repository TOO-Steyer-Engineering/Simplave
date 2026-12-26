export type CellCommitResult = { ok: true } | { ok: false; error: string };

export async function commitEditableValue<T>(args: {
  previous: T;
  next: T;
  setValue: (value: T) => void;
  save: (value: T) => Promise<CellCommitResult>;
}): Promise<CellCommitResult> {
  args.setValue(args.next);
  const result = await args.save(args.next);
  if (!result.ok) args.setValue(args.previous);
  return result;
}
