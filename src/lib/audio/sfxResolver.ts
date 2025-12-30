/**
 * Unified Sound Effect Resolver
 * Resolves SFX file paths from library, completely independent of Suno generation
 */

import path from "path";
import fs from "fs";
import { getSfxById, getDefaultSFXByType } from "@/lib/musicLibrary";

/**
 * Resolves BGM or SFX paths with fallback logic (Library -> Legacy formats)
 * This is a simplified version that only uses library files
 */
function resolveSmartAudioPath(type: 'bgm' | 'sfx', trackId: string): string | null {
    const musicDir = path.join(process.cwd(), 'public/music');

    // 1. Try Library format: trackId.mp3 (for library entries)
    const libPath = path.join(musicDir, `${trackId}.mp3`);
    if (fs.existsSync(libPath)) {
        console.log(`[SFXResolver] Found ${type.toUpperCase()} (Library): ${path.basename(libPath)}`);
        return libPath;
    }

    // 2. Try Legacy formats (SFX only)
    if (type === 'sfx') {
        const legacyPrefixes = ['impact_', 'ambient_', 'foley_'];
        for (const lp of legacyPrefixes) {
            if (trackId.startsWith(lp)) {
                const legacyPath = path.join(musicDir, `sfx_${trackId.replace(lp, '')}.mp3`);
                if (fs.existsSync(legacyPath)) {
                    console.log(`[SFXResolver] Found SFX (Legacy): ${path.basename(legacyPath)}`);
                    return legacyPath;
                }
            }
        }
    }

    return null;
}

/**
 * Resolve sound effect file path
 * Completely relies on local sound effect library, no AsyncTask queries
 * 
 * @param trackId - Optional track ID from library
 * @param type - Sound effect type (e.g., 'impact', 'explosion')
 * @returns Absolute file path or null if not found
 */
export function resolveSFXPath(
    trackId: string | undefined,
    type: string
): string | null {
    const musicDir = path.join(process.cwd(), 'public/music');

    // 1. If trackId is provided, try to find the library entry
    if (trackId) {
        // Check if it's a library SFX ID
        const sfx = getSfxById(trackId);
        if (sfx) {
            const filePath = path.join(musicDir, sfx.filename);
            if (fs.existsSync(filePath)) {
                console.log(`[SFXResolver] Found SFX by library ID: ${trackId} -> ${sfx.filename}`);
                return filePath;
            }
        }
        
        // Fallback: Try direct filename matching (for legacy or custom files)
        const localPath = resolveSmartAudioPath('sfx', trackId);
        if (localPath) return localPath;
    }
    
    // 2. Fallback: Get default SFX by type from library
    if (type) {
        const defaultSFX = getDefaultSFXByType(type);
        if (defaultSFX) {
            const filePath = path.join(musicDir, defaultSFX.filename);
            if (fs.existsSync(filePath)) {
                console.log(`[SFXResolver] Found default SFX for type '${type}': ${defaultSFX.filename}`);
                return filePath;
            }
        }
    }
    
    console.warn(`[SFXResolver] No sound effect found for type: ${type}, trackId: ${trackId || 'none'}`);
    return null;
}

