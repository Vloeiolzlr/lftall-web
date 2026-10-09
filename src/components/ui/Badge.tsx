import { HTMLAttributes } from "react";

type Tone = "neutral" | "accent" | "danger";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-surface-2 text-dim border border-hair",
  accent: "bg-accent-soft text-accent",
  danger: "bg-danger-soft text-danger",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

// 라운드를 8px가 아닌 6px(badge)로 좁혀서 잡코리아 원본보다 살짝 각진, 랭크 태그 느낌을 냅니다.
export function Badge({ tone = "neutral", className = "", ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-badge px-2.5 py-1 text-[13px] font-semibold ${toneClasses[tone]} ${className}`}
      {...props}
    />
  );
}
