/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export so the demo can be hosted on GitHub Pages with zero backend.
  output: 'export',
  images: { unoptimized: true },
};

export default nextConfig;
