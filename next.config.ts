import type { NextConfig } from "next"

const bucket = process.env.S3_BUCKET_NAME
const endpoint = process.env.S3_ENDPOINT
const storage = bucket ? new URL(endpoint || "https://" + bucket + ".s3." +
  (process.env.AWS_REGION || "ap-south-1") + ".amazonaws.com") : null

const nextConfig: NextConfig = {
  experimental: { cpus: 1 },
  poweredByHeader: false,
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ]
    if (process.env.RELEASE_TARGET === "production") {
      headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000" })
    } else {
      headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow" })
    }
    return [{ source: "/:path*", headers }]
  },
  images: {
    maximumRedirects: 0,
    remotePatterns: [
      ...["lh3.googleusercontent.com", "avatars.githubusercontent.com", "img.clerk.com", "images.clerk.dev"]
        .map(hostname => ({ protocol: "https" as const, hostname })),
      ...(storage ? [{
        protocol: "https" as const, hostname: storage.hostname, port: storage.port,
        pathname: endpoint ? storage.pathname.replace(/\/$/, "") + "/" + bucket + "/products/**" : "/products/**",
      }] : []),
    ],
  },
  typescript: { ignoreBuildErrors: false },
}

export default nextConfig
