// 서버가 켜질 때 한 번 실행돼요 (Next 14 instrumentation, #208).
// Vercel 서버는 UTC 시간이라, 날짜를 그리면 처음 화면은 UTC(예: 마감 14:59)로 나오고
// 브라우저가 한국 시간(23:59)으로 다시 그리면서 React 오류 #425 · #418 이 났어요.
// Vercel 은 TZ 환경변수를 직접 못 넣게 막아 두어서, 여기서 코드로 한국 시간을 정해요.
// (브라우저 시간대가 한국이 아닌 방문자는 여전히 브라우저 시간으로 다시 그려져요.)
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    process.env.TZ = "Asia/Seoul";
  }
}
