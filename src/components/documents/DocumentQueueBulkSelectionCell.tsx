"use client";
import { Checkbox } from "@/components/ui/checkbox";

type Props = {
  itemKey: string;
  isSelected: boolean;
  onToggle: (itemKey: string) => void;
};

export function DocumentQueueBulkSelectionCell({ itemKey, isSelected, onToggle }: Props) {
  return (
    <Checkbox checked={isSelected} onCheckedChange={(checked) => onToggle(itemKey)}
      aria-label={`Select ${itemKey}`}
     />
  );
}
