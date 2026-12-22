import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-[#7D6EF0] data-[state=checked]:to-primary data-[state=unchecked]:bg-[#33333F]",
        "focus-visible:ring-ring/50 inline-flex h-[27px] w-[46px] shrink-0 items-center rounded-full border border-transparent shadow-[inset_0_2px_6px_rgba(0,0,0,0.45)] transition-all outline-none focus-visible:ring-2",
        "data-[state=checked]:shadow-[0_4px_16px_rgba(108,92,231,0.5)] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-[21px] rounded-full bg-white shadow-[0_2px_7px_rgba(0,0,0,0.4)] ring-0",
          "transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)]",
          "data-[state=checked]:translate-x-[22px] data-[state=unchecked]:translate-x-[3px]"
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
