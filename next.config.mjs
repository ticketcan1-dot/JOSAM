// The photos sent from the admin are in Supabase Storage, in the folder « josam »
const supabase = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL.trim());
  } catch {
    return null;
  }
})();
const local = ['localhost', '127.0.0.1'].includes(supabase?.hostname); // only for tests on a computer

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ['sharp'],
  images: {
    formats: ['image/webp'],
    qualities: [75, 86],
    // The images of the film carry their version in the address
    localPatterns: [{ pathname: '/film/**' }, { pathname: '/**', search: '' }],
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/josam/**' },
      ...(supabase ? [{ protocol: supabase.protocol.slice(0, -1), hostname: supabase.hostname, port: supabase.port, pathname: '/storage/v1/object/public/josam/**' }] : []),
    ],
    dangerouslyAllowLocalIP: local,
    deviceSizes: [390, 640, 828, 1080, 1440, 1920],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  // Files read from disk by a route must be shipped with it (Vercel)
  outputFileTracingIncludes: { '/api/**/*': ['./node_modules/sharp/**/*', './node_modules/@img/**/*'] },
  async headers() {
    return [{ source: '/film/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },
};

export default nextConfig;
