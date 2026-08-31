/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: true },
  // Content is read from /content with fs at build time; keep it out of tracing surprises.
  outputFileTracingIncludes: { '/**': ['./content/**/*'] },
};
export default nextConfig;
