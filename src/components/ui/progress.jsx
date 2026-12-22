import * as React from "react";
import { cn } from "@/lib/utils";

function Progress({ className, value = 0, indicatorClassName, ...props }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("relative h-[9px] w-full overflow-hidden rounded-full bg-[#1C1C28]", className)}
      {...props}
    >
      <div
        className={cn(
          "h-full rounded-full bg-gradient-to-r from-emerald-400 to-primary transition-[width] duration-700 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]",
          indicatorClassName
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export { Progress };
