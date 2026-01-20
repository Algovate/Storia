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
import { execSync } from "node:child_process";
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

/**
 * Get git commit hash (short version, 7 characters).
 * 
 * @returns Commit hash or "unknown" if git is not available
 */
export function getGitCommitHash(): string {
    try {
        const hash = execSync("git rev-parse --short HEAD", { 
            encoding: "utf-8",
            stdio: ["ignore", "pipe", "ignore"], // Suppress stderr to avoid noise
            timeout: 5000, // 5 second timeout
        }).trim();
        return hash || "unknown";
    } catch (error) {
        // Silently fail - this is expected in some build environments (Docker, CI without git)
        return "unknown";
    }
}

/**
 * Get current git branch name.
 * 
 * @returns Branch name or "unknown" if git is not available
 */
export function getGitBranch(): string {
    try {
        const branch = execSync("git rev-parse --abbrev-ref HEAD", { 
            encoding: "utf-8",
            stdio: ["ignore", "pipe", "ignore"],
            timeout: 5000,
        }).trim();
        return branch || "unknown";
    } catch (error) {
        // Silently fail - this is expected in some build environments
        return "unknown";
    }
}

/**
 * Get git commit date (ISO format).
 * 
 * @returns Commit date or "unknown" if git is not available
 */
export function getGitCommitDate(): string {
    try {
        const date = execSync("git log -1 --format=%ci", { 
            encoding: "utf-8",
            stdio: ["ignore", "pipe", "ignore"],
            timeout: 5000,
        }).trim();
        return date || "unknown";
    } catch (error) {
        // Silently fail - this is expected in some build environments
        return "unknown";
    }
}
