import type { NextConfig } from "next";
import { loadSocketUrlFromConfig } from "./src/lib/config/build-time";

// Load socket URL from config/app.yaml at build time
// This follows workspace rules: config logic comes from config files, not env vars
const socketUrl = loadSocketUrlFromConfig();

const nextConfig: NextConfig = {
    serverExternalPackages: ['fluent-ffmpeg', '@ffmpeg-installer/ffmpeg'],
    images: {
        unoptimized: true,
        remotePatterns: [
            {
                protocol: "https",
                hostname: "**",
            },
        ],
    },
    // Expose socket URL from config to client (if configured)
    // This is derived from config/app.yaml, not a raw environment variable
    env: socketUrl ? {
        NEXT_PUBLIC_SOCKET_URL: socketUrl,
    } : {},
};

export default nextConfig;
