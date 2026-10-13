/** @type {import('next').NextConfig} */

// 서버 주소 (예: http://localhost:8080). 비어 있으면 목업 모드라 넘길 곳이 없어요.
const API = process.env.NEXT_PUBLIC_API_BASE_URL;

const nextConfig = {
  reactStrictMode: true,
  // 화면(3000)으로 온 /api · /oauth2 요청을 서버로 넘깁니다.
  // 브라우저 입장에서는 같은 주소라 로그인 쿠키가 그대로 오가고, CORS 설정도 필요 없어요.
  async rewrites() {
    if (!API) return [];
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/oauth2/:path*", destination: `${API}/oauth2/:path*` },
    ];
  },
};

export default nextConfig;
