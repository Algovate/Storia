/**
 * Build-time Configuration Utilities
 * 
 * Utilities for reading configuration at build time (e.g., in next.config.ts).
 * These functions can be used in Node.js contexts that run during the build process.
 * 
 * Note: This module uses Node.js file system APIs and should NOT be imported
 * in client-side code or server-side runtime code. Use the appropriate
 * config loaders for runtime access.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import yaml from "js-yaml";

/**
 * Load socket URL from config/app.yaml at build time.
 * 
 * This is used by next.config.ts to expose the socket URL to the client.
 * Following workspace rules: configuration logic comes from config files, not env vars.
 * 
 * @returns Socket URL from config, or undefined if not configured
 */
export function loadSocketUrlFromConfig(): string | undefined {
    try {
        const configPath = path.join(process.cwd(), "config", "app.yaml");
        if (!fs.existsSync(configPath)) {
            return undefined;
        }
        const content = fs.readFileSync(configPath, "utf-8");
        const config = yaml.load(content) as { server?: { socket_url?: string } };
        return config.server?.socket_url;
    } catch (error) {
        console.warn("[config/build-time] Failed to load socket_url from config:", error);
        return undefined;
    }
}
