import { SITE_URL } from "@/lib/site";
import { toPlainText } from "@/lib/rich-text";
import { EmploymentType, JobPostingDetail } from "@/lib/types";

// 구글 채용 검색용 구조화 데이터 (schema.org JobPosting, 8-7 SEO #54)
// https://developers.google.com/search/docs/appearance/structured-data/job-posting
// 구글은 근무 국가가 꼭 있어야 해서 지역이 "한국" 인 모집 중 공고만 내보냅니다 (아시아 · 북미 · 유럽은 나라를 알 수 없음).
// 연락처(디스코드 · 이메일)는 넣지 않아요.

const EMPLOYMENT: Record<EmploymentType, string> = { 정규: "FULL_TIME", 계약: "CONTRACTOR", 트라이아웃: "OTHER", 기타: "OTHER" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 상세 설명 블록을 간단한 HTML 로 (구글은 description 에 HTML 을 받아요) */
function toHtml(p: JobPostingDetail): string {
  const blocks = p.sections
    .filter((s) => s.kind !== "image")
    .map((s) => {
      const head = s.heading ? `<h3>${esc(s.heading)}</h3>` : "";
      if (s.items?.length) return `${head}<ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
      // 편집기 글은 태그를 빼고 줄마다 문단으로 (#111)
      const lines = toPlainText(s.body).split("\n").filter((l) => l.trim());
      return lines.length ? `${head}${lines.map((l) => `<p>${esc(l)}</p>`).join("")}` : head;
    })
    .filter(Boolean);
  return blocks.length ? blocks.join("") : `<p>${esc(p.description || p.title)}</p>`;
}

export function PostingJsonLd({ posting: p }: { posting: JobPostingDetail }) {
  if (p.status !== "OPEN" || p.region !== "한국") return null;
  const data = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: p.title,
    description: toHtml(p),
    datePosted: p.createdAt.slice(0, 10),
    ...(p.deadline ? { validThrough: p.deadline.slice(0, 10) } : {}),
    employmentType: EMPLOYMENT[p.employmentType] ?? "OTHER",
    hiringOrganization: {
      "@type": "Organization",
      name: p.org.name,
      sameAs: `${SITE_URL}/orgs/${p.org.orgId}`,
      ...(p.org.logoUrl ? { logo: p.org.logoUrl } : {}),
    },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "KR" } },
    directApply: true,
    url: `${SITE_URL}/postings/${p.postingId}`,
  };
  // </script> 로 끊기지 않게 < 를 이스케이프
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
