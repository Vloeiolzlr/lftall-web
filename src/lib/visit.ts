// 방문 기록 (lftall-api #98 방문자 수 · #173 방문 흐름).
// - 탭 번호: 브라우저 탭마다 무작위 값 (sessionStorage — 탭을 닫으면 사라지고, 쿠키가 아님)
// - 순서: 그 탭에서 몇 번째 기록인지 (1부터)
// - 들어온 곳: 탭의 첫 화면만 document.referrer (서버는 도메인만 저장)
// 목업 모드 · 관리자 화면(/admin)은 보내지 않아요. 실패해도 화면에는 아무 영향 없음

export type VisitEvent = "SIGNUP_DONE" | "APPLY_OPEN" | "APPLY_DONE";

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;
const TAB_KEY = "lftall_tab";
const SEQ_KEY = "lftall_tab_seq";

function isAdmin(path: string) {
  return path === "/admin" || path.startsWith("/admin/");
}

/** 탭 번호 · 다음 순서. sessionStorage 를 못 쓰면 (사생활 모드 일부) null → 방문자 수만 셈 */
function nextTab(): { tab: string; seq: number } | null {
  try {
    let tab = sessionStorage.getItem(TAB_KEY);
    if (!tab) {
      tab = crypto.randomUUID();
      sessionStorage.setItem(TAB_KEY, tab);
    }
    const seq = Number(sessionStorage.getItem(SEQ_KEY) ?? "0") + 1;
    sessionStorage.setItem(SEQ_KEY, String(seq));
    return { tab, seq };
  } catch {
    return null;
  }
}

function send(body: Record<string, unknown>) {
  const json = JSON.stringify(body);
  try {
    // sendBeacon: 페이지를 떠나는 중에도 보내지고, 응답을 기다리지 않아요
    if (navigator.sendBeacon?.("/api/visits", new Blob([json], { type: "application/json" }))) return;
  } catch {
    // 아래 fetch 로
  }
  fetch("/api/visits", { method: "POST", headers: { "Content-Type": "application/json" }, body: json, keepalive: true }).catch(
    () => {}
  );
}

/** 화면을 열었을 때 (VisitBeacon 이 주소가 바뀔 때마다 부름) */
export function trackView(path: string) {
  if (MOCK || isAdmin(path)) return;
  const t = nextTab();
  const ref = t?.seq === 1 && document.referrer ? document.referrer : undefined;
  send({ path, ...(t ?? {}), ...(ref ? { ref } : {}) });
}

/** 가입 완료 · 지원 창 열기 · 지원 완료. 지금 주소와 같이 보내요 (방문자 수에는 안 셈) */
export function trackEvent(event: VisitEvent) {
  if (MOCK) return;
  const path = window.location.pathname;
  if (isAdmin(path)) return;
  const t = nextTab();
  if (!t) return;
  send({ path, ...t, event });
}
