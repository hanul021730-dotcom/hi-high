import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 친구 레포 초기 경로 → 화면설계서 IA 경로
  async redirects() {
    return [
      { source: "/calendar", destination: "/schedule", permanent: true },
      { source: "/dashboard", destination: "/finance", permanent: true },
    ];
  },
};

export default nextConfig;
