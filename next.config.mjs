/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // satori and @resvg/resvg-js are node-only; keep them external so they are
  // not bundled/tree-shaken incorrectly by the server compiler.
  serverExternalPackages: ['satori', '@resvg/resvg-js'],
};

export default nextConfig;
