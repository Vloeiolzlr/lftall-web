// 방문 기록 (lftall-api #98 방문자 수 · #173 방문 흐름 · #189 세션 시간 · 재방문).
// - 탭 번호: 브라우저 탭마다 무작위 값 (sessionStorage — 탭을 닫으면 사라지고, 쿠키가 아님)
// - 순서: 그 탭에서 몇 번째 기록인지 (1부터)
// - 들어온 곳: 탭의 첫 화면만 document.referrer (서버는 도메인만 저장)
// - 익명 방문자 ID: localStorage 무작위 값 (쿠키 아님, 서버는 해시만 90일). 브라우저가 추적 거부(GPC · DNT)면 만들지도 보내지도 않음
// - LEAVE: 탭을 숨기거나 닫을 때 한 번 (마지막 화면에 머문 시간용, 조회 수에는 안 셈)
// 목업 모드 · 관리자 화면(/admin)은 보내지 않아요. 실패해도 화면에는 아무 영향 없음

export type VisitEvent = "SIGNUP_DONE" | "APPLY_OPEN" | "APPLY_DONE";

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;
const TAB_KEY = "lftall_tab";
const SEQ_KEY = "lftall_tab_seq";
const VID_KEY = "lftall_vid";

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

/** 브라우저가 추적 거부를 켰는지 (Global Privacy Control · Do Not Track) */
function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = window as Window & { doNotTrack?: string };
  return n.globalPrivacyControl === true || n.doNotTrack === "1" || w.doNotTrack === "1" || n.msDoNotTrack === "1";
}

/**
 * 익명 방문자 ID. 추적 거부 · localStorage 를 못 쓰면 null.
 * 방문 · 조회 수, 그리고 비회원 에러 보고(error-page.ts — 같은 사람이 겪은 에러인지 구분, lftall-api #233)에 씀
 */
export function visitorId(): string | null {
  try {
    if (optedOut()) {
      localStorage.removeItem(VID_KEY);
      return null;
    }
    let vid = localStorage.getItem(VID_KEY);
    if (!vid) {
      vid = crypto.randomUUID();
      localStorage.setItem(VID_KEY, vid);
    }
    return vid;
  } catch {
    return null;
  }
}

/** 탭 번호 · 지금 순서 (늘리지 않음). 아직 화면을 하나도 안 열었으면 null */
function currentTab(): { tab: string; seq: number } | null {
  try {
    const tab = sessionStorage.getItem(TAB_KEY);
    const seq = Number(sessionStorage.getItem(SEQ_KEY) ?? "0");
    return tab && seq > 0 ? { tab, seq } : null;
  } catch {
    return null;
  }
}

function withVid(body: Record<string, unknown>) {
  const vid = visitorId();
  return vid ? { ...body, vid } : body;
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
  send(withVid({ path, ...(t ?? {}), ...(ref ? { ref } : {}) }));
}

/** 가입 완료 · 지원 창 열기 · 지원 완료. 지금 주소와 같이 보내요 (방문자 수에는 안 셈) */
export function trackEvent(event: VisitEvent) {
  if (MOCK) return;
  const path = window.location.pathname;
  if (isAdmin(path)) return;
  const t = nextTab();
  if (!t) return;
  send(withVid({ path, ...t, event }));
}

let lastLeave = 0;

/** 탭을 숨기거나 닫을 때 (VisitBeacon). 지금 화면 순서 그대로 보내요. 1초 안에 두 번이면 한 번만 */
export function trackLeave() {
  if (MOCK) return;
  const path = window.location.pathname;
  if (isAdmin(path)) return;
  const now = Date.now();
  if (now - lastLeave < 1000) return;
  const t = currentTab();
  if (!t) return;
  lastLeave = now;
  send(withVid({ path, ...t, event: "LEAVE" }));
}
