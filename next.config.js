/** @type {import('next').NextConfig} */
function pocketBaseImagePattern() {
  const raw =
    process.env.NEXT_PUBLIC_POCKETBASE_URL?.trim() ||
    process.env.POCKETBASE_URL?.trim() ||
    process.env.PB_URL_SERVER?.trim()
  if (!raw) return null
  try {
    const u = new URL(raw)
    if (!u.hostname) return null
    return {
      protocol: u.protocol === "http:" ? "http" : "https",
      hostname: u.hostname,
      pathname: "/api/files/**",
    }
  } catch {
    return null
  }
}

const pbPattern = pocketBaseImagePattern()

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: {
    // Next 16: kualitas selain default (75) harus dicantumkan agar `/_next/image` tidak 404.
    qualities: [75, 88],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      ...(pbPattern ? [pbPattern] : []),
    ],
  },
}

module.exports = nextConfig