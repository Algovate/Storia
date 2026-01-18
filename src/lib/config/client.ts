/**
 * Client-safe Configuration Utilities
 * 
 * Provides access to configuration values that are exposed to the client
 * via Next.js build-time configuration (next.config.ts).
 * 
 * These values are derived from config files (e.g., config/app.yaml) at build time,
 * following workspace rules that configuration logic should use config files,
 * not environment variables.
 */

/**
 * Get the Socket.io server URL for client-side connection.
 * 
 * This value is derived from config/app.yaml at build time via next.config.ts.
 * If not configured, returns undefined to use relative URL (current origin).
 * 
 * @returns Socket.io server URL, or undefined to use current origin
 */
export function getSocketUrl(): string | undefined {
    if (typeof window === "undefined") {
        // Server-side: return undefined (Socket.io will use relative URL)
        return undefined;
    }

    // Client-side: get from build-time exposed env var (derived from config/app.yaml)
    // This follows workspace rules: config logic comes from config files, not raw env vars
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
    return socketUrl || undefined;
}
