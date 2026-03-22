import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { AlertCircle } from "lucide-react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const BeautifulInput = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const inputId = id || props.name;
    
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label 
            htmlFor={inputId} 
            className="text-sm font-semibold text-foreground/90 font-display block"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            className={cn(
              "flex w-full rounded-xl border-2 border-transparent bg-muted/50 px-4 py-3 text-base text-foreground transition-all duration-200",
              "placeholder:text-muted-foreground/60",
              "focus:bg-white focus:border-primary/30 focus:outline-none focus:ring-4 focus:ring-primary/10",
              "hover:bg-muted",
              error && "border-destructive/40 bg-destructive/5 focus:border-destructive focus:ring-destructive/10",
              className
            )}
            {...props}
          />
          {error && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-destructive">
              <AlertCircle className="w-5 h-5" />
            </div>
          )}
        </div>
        {error && (
          <p className="text-sm font-medium text-destructive mt-1 animate-in fade-in slide-in-from-top-1">
            {error}
          </p>
        )}
      </div>
    );
  }
);
BeautifulInput.displayName = "BeautifulInput";
