import { BrandWordmark } from "@/components/brand/BrandLogo";
import { SHELL_STRIP_HEIGHT_CLASS } from "@/lib/nav/sidebar-nav-styles";

export function SidebarBrandHeader() {
  return (
    <div
      className={`flex shrink-0 items-center border-b border-sidebar-border px-3 sm:px-4 ${SHELL_STRIP_HEIGHT_CLASS}`}
    >
      <BrandWordmark height={28} priority tone="auto" decorative />
    </div>
  );
}
