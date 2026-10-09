import { LegalPage } from "@/components/LegalPage";
import { TERMS } from "@/lib/legal";

export const metadata = { title: "이용약관 · LFTALL" };

export default function TermsPage() {
  return <LegalPage doc={TERMS} other={{ href: "/privacy", label: "개인정보처리방침" }} />;
}
