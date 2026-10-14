export const metadata = { title: "관리자 · LFTALL", robots: { index: false, follow: false } };

// /admin 아래 공통 — 검색 제외만 둡니다.
// 로그인 확인 · 사이드바는 (panel)/layout.tsx 가 맡아요. 괄호 폴더는 주소에 안 나타납니다 (/admin/(panel)/audit → /admin/audit).
// /admin/login · /admin/invite 는 (panel) 밖에 있어서 로그인 전에도 열립니다.
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
