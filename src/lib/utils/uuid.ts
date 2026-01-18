/**
 * UUID utility for server-side code
 *
 * Uses dynamic import to support uuid v13+ (ES Module) in CommonJS context.
 * This module lazily loads uuid on first use and caches it for synchronous access.
 */

let uuidV4: (() => string) | null = null;
let uuidLoadPromise: Promise<void> | null = null;

/**
 * Ensure uuid module is loaded (idempotent)
 */
async function ensureUuidLoaded(): Promise<void> {
    if (uuidV4) {
        return; // Already loaded
    }

    if (uuidLoadPromise) {
        await uuidLoadPromise; // Wait for ongoing load
        return;
    }

    // Start loading
    uuidLoadPromise = (async () => {
        try {
            const uuidModule = await import('uuid');
            uuidV4 = uuidModule.v4;
        } catch (error) {
            // Reset promise on error so we can retry
            uuidLoadPromise = null;
            throw error;
        }
    })();

    await uuidLoadPromise;
}

/**
 * Synchronous UUID v4 generator
 *
 * NOTE: This will throw if called before the module is loaded.
 * For server-side code that gets compiled to CommonJS, ensure this module
 * is imported early or use uuidv4Async() for async contexts.
 */
export function uuidv4(): string {
    if (!uuidV4) {
        throw new Error(
            'uuid module not loaded. Use uuidv4Async() in async contexts, ' +
            'or ensure uuid module is preloaded by calling ensureUuidLoaded() first.'
        );
    }
    return uuidV4();
}

/**
 * Async UUID v4 generator (safe for async contexts)
 */
export async function uuidv4Async(): Promise<string> {
    await ensureUuidLoaded();
    if (!uuidV4) {
        throw new Error('Failed to load uuid module');
    }
    return uuidV4();
}

/**
 * Preload uuid module (call at startup for sync access)
 */
export async function preloadUuid(): Promise<void> {
    await ensureUuidLoaded();
}
