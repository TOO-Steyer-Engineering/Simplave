"use client";

import * as React from "react";
import { ArrowUp, MessageSquareDashed, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { CHAT_COMPOSER_FIELD_CLASS, CHAT_COMPOSER_PILL_CLASS } from "@/lib/ui/chat-composer-pill";
import { usePhoneKeyboardBottomInset } from "@/lib/ui/phone-virtual-keyboard";

/** Shared shadcn-style chat card chrome for Atlas + internal chat. */
function ChatSurface({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-surface"
      className={cn("flex min-h-0 flex-1 flex-col bg-background", className)}
      {...props}
    />
  );
}

function ChatSurfaceHeader({
  title,
  subtitle,
  className,
  actions,
  dragProps,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  dragProps?: {
    enabled?: boolean;
    isDragging?: boolean;
    hint?: string;
    onPointerDown?: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerMove?: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerUp?: (event: React.PointerEvent<HTMLElement>) => void;
    onPointerCancel?: (event: React.PointerEvent<HTMLElement>) => void;
  };
}) {
  const isMobile = useIsMobile();
  return (
    <div
      data-slot="chat-surface-header"
      className={cn(
        "flex shrink-0 items-start justify-between gap-3 border-b border-border/80",
        isMobile
          ? "px-3 pb-2 pt-[calc(var(--mobile-chrome-top)+0.5rem)]"
          : "px-4 py-3",
        dragProps?.enabled && "touch-none select-none",
        dragProps?.enabled && (dragProps.isDragging ? "cursor-grabbing" : "cursor-grab"),
        className,
      )}
      title={dragProps?.enabled ? dragProps.hint : undefined}
      onPointerDown={dragProps?.enabled ? dragProps.onPointerDown : undefined}
      onPointerMove={dragProps?.enabled ? dragProps.onPointerMove : undefined}
      onPointerUp={dragProps?.enabled ? dragProps.onPointerUp : undefined}
      onPointerCancel={dragProps?.enabled ? dragProps.onPointerCancel : undefined}
      {...props}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="truncate text-base font-semibold tracking-tight text-foreground">
          {title}
        </div>
        {subtitle ? (
          <div className="truncate text-sm text-muted-foreground">{subtitle}</div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-1" data-no-drag>
          {actions}
        </div>
      ) : null}
    </div>
  );
}

function ChatSurfaceIconButton({
  className,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn("size-8 shrink-0 rounded-[5px]", className)}
      {...props}
    />
  );
}

function ChatSurfaceEmpty({
  title,
  description,
  className,
  icon,
  ...props
}: React.ComponentProps<"div"> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div
      data-slot="chat-surface-empty"
      className={cn("flex min-h-0 flex-1 items-center justify-center px-6 py-8", className)}
      {...props}
    >
      <Empty className="border-0 p-0">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-3 size-12 rounded-[5px] [&_svg]:size-5">
            {icon ?? <MessageSquareDashed aria-hidden="true" />}
          </EmptyMedia>
          <EmptyTitle className="text-xl font-semibold tracking-tight">{title}</EmptyTitle>
          {description ? (
            <EmptyDescription className="max-w-xs text-sm leading-relaxed">
              {description}
            </EmptyDescription>
          ) : null}
        </EmptyHeader>
      </Empty>
    </div>
  );
}

function ChatSurfaceBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="chat-surface-body"
      className={cn("flex min-h-0 flex-1 flex-col", className)}
      {...props}
    />
  );
}

function ChatSurfaceComposer({
  value,
  onValueChange,
  onSubmit,
  onKeyDown,
  placeholder,
  disabled,
  sendLabel,
  leading,
  trailing,
  inputRef,
  className,
  formProps,
  "data-testid": dataTestId,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder: string;
  disabled?: boolean;
  sendLabel: string;
  leading?: React.ReactNode | false;
  trailing?: React.ReactNode;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
  className?: string;
  formProps?: Omit<React.ComponentProps<"form">, "onSubmit" | "className" | "children">;
  "data-testid"?: string;
}) {
  const isMobile = useIsMobile();
  const [keyboardArmed, setKeyboardArmed] = React.useState(false);
  const keepKeyboardClosed = isMobile && !keyboardArmed;
  const keyboardInset = usePhoneKeyboardBottomInset();

  return (
    <form
      data-slot="chat-surface-composer"
      data-testid={dataTestId}
      className={cn(
        "shrink-0 px-3 pb-3 pt-1",
        isMobile && "relative z-20 bg-[var(--shell-main-bg)]",
        className,
      )}
      style={
        isMobile && keyboardInset > 0
          ? { transform: `translateY(-${keyboardInset}px)` }
          : undefined
      }
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled && value.trim()) onSubmit();
      }}
      {...formProps}
    >
      <div className={CHAT_COMPOSER_PILL_CLASS}>
        {leading === false ? null : (
          leading ?? (
            <ChatSurfaceIconButton aria-label="Mehr" disabled className="opacity-50">
              <Plus aria-hidden="true" />
            </ChatSurfaceIconButton>
          )
        )}
        <Textarea
          ref={inputRef}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={onKeyDown}
          onPointerDown={() => {
            if (isMobile) setKeyboardArmed(true);
          }}
          rows={1}
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={disabled}
          readOnly={keepKeyboardClosed}
          inputMode={keepKeyboardClosed ? "none" : "text"}
          data-testid={dataTestId ? `${dataTestId}-field` : undefined}
          className={cn(CHAT_COMPOSER_FIELD_CLASS, "max-h-32 resize-none")}
        />
        {trailing}
        <ChatSurfaceIconButton
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label={sendLabel}
          title={sendLabel}
          data-testid={dataTestId ? `${dataTestId.replace("composer", "send")}` : undefined}
        >
          <ArrowUp aria-hidden="true" />
        </ChatSurfaceIconButton>
      </div>
    </form>
  );
}

export {
  ChatSurface,
  ChatSurfaceBody,
  ChatSurfaceComposer,
  ChatSurfaceEmpty,
  ChatSurfaceHeader,
  ChatSurfaceIconButton,
};
