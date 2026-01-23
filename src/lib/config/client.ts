/**
 * Client-side Configuration Access
 * 
 * Provides client-side access to system configuration through API endpoints.
 * DO NOT import server-side config loaders here.
 */

import { apiGet } from "@/lib/utils/apiClient";

export interface AudioSettingsResponse {
    audioEnabled: boolean;
    source: "database" | "config";
    updatedAt: string | null;
    updatedBy: string | null;
}

/**
 * Get audio settings from the API (client-side)
 * This is a cached version that can be used in components
 */
let audioSettingsCache: AudioSettingsResponse | null = null;
let audioSettingsCacheTime: number = 0;
const CACHE_DURATION = 60000; // 1 minute cache

export async function getAudioSettings(): Promise<AudioSettingsResponse | null> {
    // Return cached value if still valid
    const now = Date.now();
    if (audioSettingsCache && (now - audioSettingsCacheTime) < CACHE_DURATION) {
        return audioSettingsCache;
    }

    try {
        // Use public endpoint that works for all authenticated users
        // Admin-only write operations use /api/admin/audio-settings
        const result = await apiGet<AudioSettingsResponse>("/api/audio-settings");
        if (result.success && result.data) {
            audioSettingsCache = result.data;
            audioSettingsCacheTime = now;
            return result.data;
        }
    } catch (error) {
        console.error("[ClientConfig] Failed to fetch audio settings:", error);
    }

    // Return default if API fails (default to enabled)
    return { audioEnabled: true, source: "config", updatedAt: null, updatedBy: null };
}

/**
 * Clear the audio settings cache
 * Call this after updating settings
 */
export function clearAudioSettingsCache(): void {
    audioSettingsCache = null;
    audioSettingsCacheTime = 0;
}

/**
 * Get Socket.io server URL (client-side)
 * Returns the URL from environment variable (set by next.config.ts from config/app.yaml)
 * Falls back to same origin if not configured
 */
export function getSocketUrl(): string {
    // Socket URL is exposed via NEXT_PUBLIC_SOCKET_URL env var (set in next.config.ts from config/app.yaml)
    // If not set, default to same origin (recommended for most deployments)
    if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_SOCKET_URL) {
        return process.env.NEXT_PUBLIC_SOCKET_URL;
    }
    // Default to same origin (socket.io will use current window location)
    return "";
}
