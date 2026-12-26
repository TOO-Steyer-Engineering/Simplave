import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type DatevConnectionCardProps = {
  name: string;
  program: string;
  advisorNo: string | null;
  clientNo: string | null;
  advisorLabel: string;
  clientLabel: string;
  selected?: boolean;
  onSelect?: () => void;
};

export function DatevConnectionCard({
  name,
  program,
  advisorNo,
  clientNo,
  advisorLabel,
  clientLabel,
  selected = false,
  onSelect,
}: DatevConnectionCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "rounded-[5px] border p-4 text-left transition-colors",
        "border-[var(--shell-border-subtle)] bg-[var(--shell-surface,transparent)]",
        "hover:bg-[var(--shell-muted-bg)]",
        selected && "ring-2 ring-[var(--shell-accent,hsl(var(--ring)))]",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="truncate font-medium text-[var(--shell-text-primary)]">{name}</p>
        <Badge variant={program === "LODAS" ? "secondary" : "outline"}>{program}</Badge>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{advisorLabel}</dt>
          <dd className="mt-0.5 font-mono">{advisorNo || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{clientLabel}</dt>
          <dd className="mt-0.5 font-mono">{clientNo || "—"}</dd>
        </div>
      </dl>
    </button>
  );
}
