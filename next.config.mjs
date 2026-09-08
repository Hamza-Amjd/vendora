/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        remotePatterns: [
          {
            protocol: "https",
            hostname: "res.cloudinary.com",
            pathname: "/**",
          },
        ],
    },
    // CORS is no longer a blanket header. One deployment now serves every
    // store, so allowed origins are per-tenant and applied inside route
    // handlers via `withCors()` in lib/tenant-context.ts.
};

export default nextConfig;
