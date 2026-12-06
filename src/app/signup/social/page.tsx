import { Suspense } from "react";
import { SocialSignupForm } from "@/components/auth/SocialSignupForm";
import { glow } from "@/lib/home";
import { getTranslations } from "next-intl/server";

// 구글 · 디스코드로 처음 오면 서버가 계정 대신 가입 대기를 만들고 여기로 보냅니다 (lftall-api #154).
// 회원 종류 · 이름 · 약관을 고르면 가입 (대기는 30분, 쿠키 lftall_oauth_signup)
export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("metaSocial"), robots: { index: false } };
}

export default function SocialSignupPage() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-bg">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={glow("45% 80% at 10% 0%", "40% 70% at 90% 100%")} />
      <main className="relative mx-auto w-full max-w-[520px] px-4 pb-16 pt-8 sm:px-6 sm:pb-24 sm:pt-16">
        {/* ?next= 를 읽으므로 Suspense 경계가 필요합니다 */}
        <Suspense
          fallback={<div className="h-[520px] rounded-card border border-hair bg-surface shadow-card dark:shadow-card-dark" />}
        >
          <SocialSignupForm />
        </Suspense>
      </main>
    </div>
  );
}
