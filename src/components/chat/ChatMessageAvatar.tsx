"use client";


import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { sidebarUserInitials } from "@/lib/hr/sidebar-user-display-name";
import { userAvatarPublicPath } from "@/lib/user-avatar/public-avatar";
import { cn } from "@/lib/utils";
import { Stars03 } from "@/components/icons/duotone";

function ChatUserMessageAvatar({
  userId,
  name,
  avatarUrl,
  className,
}: {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  className?: string;
}) {
  const src = avatarUrl?.trim() || userAvatarPublicPath(userId);
  const initials = sidebarUserInitials(name);

  return (
    <Avatar
      size="default"
      className={cn("size-8 rounded-[5px] after:rounded-[5px]", className)}
    >
      <AvatarImage src={src} alt="" className="rounded-[5px]" />
      <AvatarFallback className="rounded-[5px] text-xs font-medium">{initials}</AvatarFallback>
    </Avatar>
  );
}

function AtlasMessageAvatar({ className }: { className?: string }) {
  return (
    <Avatar size="default" className={cn("size-8 rounded-[5px] after:rounded-[5px]", className)}>
      <AvatarFallback className="rounded-[5px] bg-[var(--shell-muted-bg)] text-[var(--shell-text-primary)]">
        <Stars03 className="size-4 shrink-0" aria-hidden="true" />
      </AvatarFallback>
    </Avatar>
  );
}

export { AtlasMessageAvatar, ChatUserMessageAvatar };
