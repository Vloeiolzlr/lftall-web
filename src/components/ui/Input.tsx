import { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Input({ label, error, id, className = "", ...props }: InputProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        className={`h-10 w-full rounded-control border bg-bg px-3 text-[15px] text-ink transition-[border-color,background-color] duration-200 ease-lfall placeholder:text-dim ${
          error ? "border-danger" : "border-hair hover:border-accent-fill"
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1.5 text-[15px] font-medium text-danger">{error}</p>}
    </div>
  );
}
