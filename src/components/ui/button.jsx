import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[13px] font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98] hover:-translate-y-px",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-br from-[#7D6EF0] via-primary to-[#5B4BD6] text-primary-foreground shadow-[0_8px_24px_rgba(108,92,231,0.42),inset_0_1px_0_rgba(255,255,255,0.28)] hover:shadow-[0_12px_30px_rgba(108,92,231,0.55)]",
        secondary:
          "bg-secondary/80 text-secondary-foreground border border-border shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:bg-[#1E1E2A] hover:shadow-[0_8px_20px_rgba(0,0,0,0.35)]",
        outline:
          "border border-border bg-transparent hover:bg-accent/40 text-foreground",
        ghost: "hover:bg-accent/40 text-foreground",
        destructive:
          "bg-secondary/80 text-[#FF8A7A] border border-border hover:bg-destructive/15",
        link: "text-primary underline-offset-4 hover:underline hover:translate-y-0",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-[10px] px-6",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  }
);

function Button({ className, variant, size, type = "button", ...props }) {
  return (
    <button
      type={type}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
