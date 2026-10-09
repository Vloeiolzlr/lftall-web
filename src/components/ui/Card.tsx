import { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark ${className}`}
      {...props}
    />
  );
}
