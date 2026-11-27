import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@vibestack/schema", "@vibestack/linter"],
};

export default nextConfig;
