import { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "subtle" | "ghost";

const variantClasses: Record<Variant, string> = {
  primary: "bg-accent-fill text-accent-fill-ink hover:brightness-95",
  subtle: "bg-surface text-ink hover:bg-surface-2",
  ghost: "bg-transparent text-ink border border-hair hover:border-accent-fill",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex h-9 items-center rounded-control px-4 text-sm font-semibold transition-colors duration-200 ease-lfall ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
}
