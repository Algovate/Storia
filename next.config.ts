import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: ['fluent-ffmpeg', '@ffmpeg-installer/ffmpeg'],
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "**",
            },
        ],
    },
};

export default nextConfig;
