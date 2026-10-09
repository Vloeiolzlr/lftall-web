// LFTALL 스플릿 워드마크 — LFT 굵게 · 청록 바 · ALL 가늘게.
// 색은 토큰(text-ink / bg-accent-fill)을 따라 라이트·다크가 자동 전환됩니다. 원본: public/brand/lftall-wordmark*.svg
export function Logo({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="LFTALL"
      className={`inline-flex items-center whitespace-nowrap leading-none text-ink ${className}`}
      style={{ gap: Math.round(size * 0.3), fontSize: size }}
    >
      <span className="font-black tracking-[-0.045em]">LFT</span>
      <span
        aria-hidden
        className="rounded-[1px] bg-accent-fill"
        style={{ width: 2, height: Math.round(size * 0.8) }}
      />
      <span className="font-light tracking-[-0.02em]">ALL</span>
    </span>
  );
}
