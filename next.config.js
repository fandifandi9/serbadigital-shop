/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Next 16: kualitas selain default (75) harus dicantumkan agar `/_next/image` tidak 404.
    qualities: [75, 88],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
}

module.exports = nextConfig