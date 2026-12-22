import * as React from "react";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui-style sidebar primitives, sized for KatBridge's fixed
 * Prism/macOS navigation rail (232px, section labels, indigo pill).
 */

function Sidebar({ className, ...props }) {
  return (
    <aside
      data-slot="sidebar"
      className={cn(
        "flex w-[232px] shrink-0 flex-col border-r border-sidebar-border px-3 py-4",
        "bg-[linear-gradient(180deg,rgba(26,26,38,0.92),rgba(15,15,22,0.96))] shadow-[18px_0_44px_rgba(0,0,0,0.35)] backdrop-blur-xl",
        className
      )}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }) {
  return <div data-slot="sidebar-header" className={cn("flex flex-col gap-2", className)} {...props} />;
}

function SidebarContent({ className, ...props }) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn("flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("mt-auto border-t border-sidebar-border px-2.5 pt-3 text-[11.5px] leading-relaxed text-muted-foreground/80", className)}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }) {
  return <div data-slot="sidebar-group" className={cn("relative flex w-full min-w-0 flex-col", className)} {...props} />;
}

function SidebarGroupLabel({ className, ...props }) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn(
        "flex h-8 shrink-0 items-center px-2.5 pt-2 text-[10.5px] font-bold tracking-[1.2px] text-muted-foreground/70 uppercase",
        className
      )}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }) {
  return <ul data-slot="sidebar-menu" className={cn("flex w-full min-w-0 flex-col gap-0.5", className)} {...props} />;
}

function SidebarMenuItem({ className, ...props }) {
  return <li data-slot="sidebar-menu-item" className={cn("group/menu-item relative", className)} {...props} />;
}

function SidebarMenuButton({ className, isActive = false, badge, children, ...props }) {
  return (
    <button
      type="button"
      data-slot="sidebar-menu-button"
      data-active={isActive}
      className={cn(
        "peer/menu-button flex w-full items-center gap-2.5 overflow-hidden rounded-[9px] border border-transparent px-2.5 py-2 text-left text-[13.5px] text-sidebar-foreground/85 outline-none transition-all duration-200",
        "[&_svg]:size-[17px] [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
        "hover:translate-x-0.5 hover:bg-white/[0.045] hover:text-sidebar-foreground",
        "focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
        isActive &&
          "border-violet-400/35 bg-[linear-gradient(90deg,rgba(108,92,231,0.42),rgba(108,92,231,0.16))] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_6px_18px_rgba(108,92,231,0.22)] [&_svg]:text-violet-200",
        className
      )}
      {...props}
    >
      {children}
      {badge ? <span className="ml-auto text-[11px] text-muted-foreground/80">{badge}</span> : null}
    </button>
  );
}

function SidebarSeparator({ className, ...props }) {
  return (
    <div
      data-slot="sidebar-separator"
      className={cn("mx-2.5 my-2 h-px bg-sidebar-border", className)}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarSeparator,
};
