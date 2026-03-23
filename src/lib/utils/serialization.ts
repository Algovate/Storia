/**
 * Centralized Serialization Utilities
 * 
 * Provides safe and consistent JSON serialization/deserialization 
 * to be used across API routes and services.
 */

/**
 * Safely serialize value to JSON string for database storage (Json fields)
 * Handles null, undefined, strings, and complex objects.
 */
export function toJsonString(value: unknown): string | null {
    if (value === undefined) return null;
    if (value === null) return null;
    if (typeof value === "string") {
        // If it's already a valid JSON string (starts with [ or {), keep it as is
        // but typically we want to ensure it's not double-serialized.
        // Prisma Json fields expect a JS object or a JSON string.
        try {
            JSON.parse(value);
            return value;
        } catch {
            return JSON.stringify(value);
        }
    }
    try {
        return JSON.stringify(value);
    } catch (e) {
        console.error("[Serialization] Failed to stringify value:", e);
        return null;
    }
}

/**
 * Safely parse JSON from a string or return the value if already an object.
 */
export function safeParseJson<T>(value: unknown, defaultValue: T): T {
    if (value === null || value === undefined) return defaultValue;
    if (typeof value !== "string") return value as T;
    
    try {
        return JSON.parse(value) as T;
    } catch (e) {
        console.warn("[Serialization] Failed to parse JSON:", e);
        return defaultValue;
    }
}
