import type { NextConfig } from "next";
import { dirname } from "path";
import { fileURLToPath } from "url";
import { loadSocketUrlFromConfig, getGitCommitHash, getGitBranch, getGitCommitDate } from "./src/lib/config/build-time";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load socket URL from config/app.yaml at build time
// This follows workspace rules: config logic comes from config files, not env vars
const socketUrl = loadSocketUrlFromConfig();

// Get git revision information at build time
const gitCommitHash = getGitCommitHash();
const gitBranch = getGitBranch();
const gitCommitDate = getGitCommitDate();

const nextConfig: NextConfig = {
    serverExternalPackages: ['fluent-ffmpeg', '@ffmpeg-installer/ffmpeg', 'canvas', 'unzipper'],
    outputFileTracingRoot: __dirname,
    eslint: {
        ignoreDuringBuilds: true,
    },
    images: {
        unoptimized: true,
        remotePatterns: [
            {
                protocol: "https",
                hostname: "**",
            },
        ],
    },
    // Note: Body size limits for App Router API routes are controlled by the hosting environment
    // For self-hosted deployments, configure your HTTP server (e.g., Express, NGINX) to accept larger payloads
    // For Vercel/serverless, consider using direct uploads to object storage instead
    // Expose socket URL from config to client (if configured)
    // This is derived from config/app.yaml, not a raw environment variable
    // Also expose git revision information for version tracking
    env: {
        ...(socketUrl ? { NEXT_PUBLIC_SOCKET_URL: socketUrl } : {}),
        NEXT_PUBLIC_GIT_COMMIT_HASH: gitCommitHash,
        NEXT_PUBLIC_GIT_BRANCH: gitBranch,
        NEXT_PUBLIC_GIT_COMMIT_DATE: gitCommitDate,
    },
};

export default nextConfig;
