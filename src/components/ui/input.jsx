import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type = "text", ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground/60 flex h-9 w-full min-w-0 rounded-[10px] border border-border bg-black/40 px-3.5 py-1 text-[13.5px] shadow-xs transition-[color,box-shadow,border-color] outline-none",
        "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/35",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Input };
