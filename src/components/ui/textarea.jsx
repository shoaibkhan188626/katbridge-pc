import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "placeholder:text-muted-foreground/60 flex min-h-[74px] w-full rounded-[10px] border border-border bg-black/40 px-3.5 py-2.5 text-[13.5px] shadow-xs transition-[color,box-shadow,border-color] outline-none",
        "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/35",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
