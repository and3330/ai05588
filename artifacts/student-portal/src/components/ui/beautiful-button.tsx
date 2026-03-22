import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const BeautifulButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    const baseStyles = "relative inline-flex items-center justify-center font-display font-semibold transition-all duration-200 focus:outline-none focus:ring-4 disabled:opacity-50 disabled:pointer-events-none disabled:transform-none overflow-hidden group";
    
    const variants = {
      primary: "bg-gradient-to-r from-primary to-primary/90 text-white shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 active:translate-y-0 active:shadow-md focus:ring-primary/20",
      secondary: "bg-gradient-to-r from-secondary to-secondary/90 text-white shadow-lg shadow-secondary/25 hover:shadow-xl hover:shadow-secondary/30 hover:-translate-y-0.5 active:translate-y-0 active:shadow-md focus:ring-secondary/20",
      outline: "bg-transparent border-2 border-primary/20 text-primary hover:border-primary hover:bg-primary/5 active:bg-primary/10 focus:ring-primary/20",
      ghost: "bg-transparent text-foreground/80 hover:text-primary hover:bg-primary/10 active:bg-primary/20 focus:ring-primary/20",
    };
    
    const sizes = {
      sm: "px-4 py-2 text-sm rounded-lg",
      md: "px-6 py-3 text-base rounded-xl",
      lg: "px-8 py-4 text-lg rounded-2xl",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {/* Subtle shine effect on hover for primary/secondary */}
        {(variant === "primary" || variant === "secondary") && (
          <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent group-hover:animate-[shimmer_1.5s_infinite]" />
        )}
        
        {isLoading && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
        <span className={cn("relative z-10 flex items-center justify-center gap-2", isLoading && "opacity-90")}>
          {children}
        </span>
      </button>
    );
  }
);
BeautifulButton.displayName = "BeautifulButton";
