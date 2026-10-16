import { ReactNode } from "react";

// 입력·관리 화면 공용 제목 띠 — 다른 페이지보다 옅은 글로우 · 낮은 높이.
// 내 프로필 편집 · 구단 관리 · 공고 등록/수정 · 구단 정보 수정이 같은 모양을 씁니다.
export function FormTitleBand({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-hair bg-bg">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(40% 120% at 8% 0%, color-mix(in srgb, var(--accent-fill) 18%, transparent), transparent 70%), radial-gradient(35% 100% at 92% 100%, color-mix(in srgb, var(--accent-fill) 10%, transparent), transparent 70%)",
        }}
      />
      <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-7 pt-8 sm:px-6">{children}</div>
    </section>
  );
}

/** 글로우 위에 얹는 보조 버튼·칩용 반투명 바탕 */
export const GLASS_BG = { background: "color-mix(in srgb, var(--surface) 80%, transparent)" } as const;
