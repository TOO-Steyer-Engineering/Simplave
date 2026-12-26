"use client";

export type OperationServiceProfileLibraryPanelLabels = {
  title: string;
  code: string;
  name: string;
  status: string;
  empty: string;
};

type Profile = { id: string; code: string; name: string; status: string };

type Props = {
  profiles: Profile[];
  labels: OperationServiceProfileLibraryPanelLabels;
};

export function OperationServiceProfileLibraryPanel({ profiles, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {profiles.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {profiles.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <span className="font-medium">{p.code}</span>
              <span className="text-muted-foreground">{p.name}</span>
              <span className={`px-1.5 py-0.5 rounded ${p.status === "active" ? "bg-[var(--status-ok-bg)]" : "bg-[var(--color-neutral-100)]"}`}>{p.status}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
