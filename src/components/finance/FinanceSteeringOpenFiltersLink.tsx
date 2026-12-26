"use client";

type Props = {
  label: string;
  sectionId: string;
};

export function FinanceSteeringOpenFiltersLink({ label, sectionId }: Props) {
  return (
    <button
      type="button"
      className="ui-link shrink-0 text-xs font-medium"
      onClick={() => {
        const hash = `#${sectionId}`;
        if (window.location.hash !== hash) {
          window.location.hash = sectionId;
        } else {
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {label}
    </button>
  );
}
