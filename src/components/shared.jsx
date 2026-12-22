import React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, sub }) {
  return (
    <div className="mb-[22px]">
      <h1 className="grad-text text-[27px] font-bold tracking-[-0.5px]">{title}</h1>
      {sub ? <p className="mt-[5px] text-[13.5px] text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

export function Stat({ label, value, className }) {
  return (
    <div className={className}>
      <label className="mb-[5px] block text-[10.5px] font-bold tracking-[1px] text-muted-foreground/80">
        {label}
      </label>
      <b className="grad-text-green text-[21px] font-[650]">{value}</b>
    </div>
  );
}

export function RowLine({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 border-t border-border px-1 py-[11px] first:border-t-0",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function RowGrow({ title, sub, titleClassName }) {
  return (
    <div className="min-w-0 flex-1">
      <b className={cn("block truncate text-[13.5px]", titleClassName)}>{title}</b>
      {sub ? <span className="text-xs text-muted-foreground">{sub}</span> : null}
    </div>
  );
}
