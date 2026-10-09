/** 첫 에러 위치로 부드럽게 스크롤합니다.
 *  환경이 "모션 줄이기" 로 보고되면 scroll-behavior:smooth 가 무시되므로 직접 보간합니다. */
export function smoothScrollToEl(el: Element, offset = 230, ms = 420) {
  const from = window.scrollY;
  const max = document.body.scrollHeight - window.innerHeight;
  const to = Math.max(0, Math.min(el.getBoundingClientRect().top + from - offset, Math.max(max, 0)));
  if (Math.abs(to - from) < 2) return;
  const t0 = performance.now();
  const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const step = (now: number) => {
    const p = Math.min((now - t0) / ms, 1);
    window.scrollTo(0, from + (to - from) * ease(p));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** data-err 앵커 → 없으면 컨트롤 id 로 대체 탐색 */
export function findErrorAnchor(key: string, idPrefix: string) {
  const id = key === "staffPosition" ? "staff-position" : key;
  return (
    document.querySelector(`[data-err="${key}"]`) ?? document.getElementById(`${idPrefix}-${id}`)
  );
}
