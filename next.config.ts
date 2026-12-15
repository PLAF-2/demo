import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["sharp"],
  devIndicators: false,
  // 공연 사진과 밴드 로고를 서버 액션으로 받는다. 브라우저에서 2000px로 줄여 보내지만 여유를 둔다.
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};
export default config;
