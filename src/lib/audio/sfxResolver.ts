/**
 * Unified Sound Effect Resolver
 * Resolves SFX file paths from library, completely independent of Suno generation
 * Supports both legacy musicLibrary and new enhanced sfxLibrary
 */

import path from "path";
import fs from "fs";
import { getSfxById, getDefaultSFXByType } from "@/lib/audio/bgm/library";
import { getRuntimeSfxById, getRuntimeCandidatesByType } from "@/lib/audio/sfxLibraryRuntime";

// Base directories for audio files
const MUSIC_DIR = () => path.join(process.cwd(), 'public/music');
const SFX_DIR = () => path.join(process.cwd(), 'public/sfx');

/**
 * Resolves BGM or SFX paths with fallback logic (Library -> Legacy formats)
 * This is a simplified version that only uses library files
 */
function resolveSmartAudioPath(type: 'bgm' | 'sfx', trackId: string): string | null {
    const musicDir = MUSIC_DIR();
    const sfxDir = SFX_DIR();

    // 1. Try new SFX directory first (for new library entries)
    if (type === 'sfx') {
        const newSfxPath = path.join(sfxDir, `${trackId}.mp3`);
        if (fs.existsSync(newSfxPath)) {
            console.log(`[SFXResolver] Found SFX (New Library): ${path.basename(newSfxPath)}`);
            return newSfxPath;
        }
    }

    // 2. Try legacy music directory
    const libPath = path.join(musicDir, `${trackId}.mp3`);
    if (fs.existsSync(libPath)) {
        console.log(`[SFXResolver] Found ${type.toUpperCase()} (Legacy Library): ${path.basename(libPath)}`);
        return libPath;
    }

    // 3. Try Legacy formats (SFX only)
    if (type === 'sfx') {
        const legacyPrefixes = ['impact_', 'ambient_', 'foley_', 'env_', 'trans_', 'emotion_', 'ui_'];
        for (const lp of legacyPrefixes) {
            if (trackId.startsWith(lp)) {
                // Try in new SFX directory
                const newPath = path.join(sfxDir, `${trackId}.mp3`);
                if (fs.existsSync(newPath)) {
                    console.log(`[SFXResolver] Found SFX (New Format): ${path.basename(newPath)}`);
                    return newPath;
                }

                // Try legacy sfx_ prefix format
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
 * Supports both legacy musicLibrary and new enhanced sfxLibrary
 * 
 * Resolution order:
 * 1. Try new enhanced library by ID
 * 2. Try legacy musicLibrary by ID
 * 3. Try direct file path matching
 * 4. Fallback to default SFX by type
 * 
 * @param trackId - Optional track ID from library
 * @param type - Sound effect type (e.g., 'impact', 'explosion')
 * @returns Absolute file path or null if not found
 */
export function resolveSFXPath(
    trackId: string | undefined,
    type: string
): string | null {
    const musicDir = MUSIC_DIR();
    const sfxDir = SFX_DIR();

    // 1. If trackId is provided, try to find the library entry
    if (trackId) {
        const generatedPath = path.join(musicDir, `sfx_${trackId}.mp3`);
        if (fs.existsSync(generatedPath)) {
            console.log(`[SFXResolver] Found generated SFX: ${path.basename(generatedPath)}`);
            return generatedPath;
        }

        // 1a. Try new enhanced library first
        const enhancedSfx = getRuntimeSfxById(trackId);
        if (enhancedSfx) {
            // Try new SFX directory
            const categorizedPath = path.join(sfxDir, enhancedSfx.category, enhancedSfx.filename);
            if (fs.existsSync(categorizedPath)) {
                console.log(`[SFXResolver] Found SFX by enhanced library ID: ${trackId} -> ${enhancedSfx.filename}`);
                return categorizedPath;
            }

            const newPath = path.join(sfxDir, enhancedSfx.filename);
            if (fs.existsSync(newPath)) {
                console.log(`[SFXResolver] Found SFX by enhanced library ID: ${trackId} -> ${enhancedSfx.filename}`);
                return newPath;
            }
            // Fallback to music directory
            const legacyPath = path.join(musicDir, enhancedSfx.filename);
            if (fs.existsSync(legacyPath)) {
                console.log(`[SFXResolver] Found SFX by enhanced library ID (music dir): ${trackId} -> ${enhancedSfx.filename}`);
                return legacyPath;
            }
        }

        // 1b. Try legacy library
        const legacySfx = getSfxById(trackId);
        if (legacySfx) {
            const filePath = path.join(musicDir, legacySfx.filename);
            if (fs.existsSync(filePath)) {
                console.log(`[SFXResolver] Found SFX by legacy library ID: ${trackId} -> ${legacySfx.filename}`);
                return filePath;
            }
        }

        // 1c. Fallback: Try direct filename matching
        const localPath = resolveSmartAudioPath('sfx', trackId);
        if (localPath) return localPath;
    }

    // 2. Fallback: Get valid default SFX by type from library (checking availability)
    if (type) {
        // 2a. Try enhanced library candidates
        // We get a list of candidates (mapped default + others) and check which one actually exists
        const candidates = getRuntimeCandidatesByType(type);

        for (const candidate of candidates) {
            const categorizedPath = path.join(sfxDir, candidate.category, candidate.filename);
            if (fs.existsSync(categorizedPath)) {
                console.log(`[SFXResolver] Found SFX for type '${type}' (enhanced candidate): ${candidate.filename}`);
                return categorizedPath;
            }

            const newPath = path.join(sfxDir, candidate.filename);
            if (fs.existsSync(newPath)) {
                console.log(`[SFXResolver] Found SFX for type '${type}' (enhanced candidate): ${candidate.filename}`);
                return newPath;
            }
            // check legacy path just in case
            const legacyPath = path.join(musicDir, candidate.filename);
            if (fs.existsSync(legacyPath)) {
                console.log(`[SFXResolver] Found SFX for type '${type}' (enhanced candidate, music dir): ${candidate.filename}`);
                return legacyPath;
            }
        }

        // 2b. Try legacy library default (if still not found)
        const legacyDefault = getDefaultSFXByType(type);
        if (legacyDefault) {
            const filePath = path.join(musicDir, legacyDefault.filename);
            if (fs.existsSync(filePath)) {
                console.log(`[SFXResolver] Found default SFX for type '${type}' (legacy): ${legacyDefault.filename}`);
                return filePath;
            }
        }
    }

    console.warn(`[SFXResolver] No sound effect found for type: ${type}, trackId: ${trackId || 'none'}`);
    return null;
}

/**
 * Check if a sound effect file exists in any of the supported directories
 */
export function sfxFileExists(filename: string): boolean {
    const sfxPath = path.join(SFX_DIR(), filename);
    const musicPath = path.join(MUSIC_DIR(), filename);
    return fs.existsSync(sfxPath) || fs.existsSync(musicPath);
}

/**
 * Get the full path for a sound effect file
 */
export function getSfxFilePath(filename: string): string | null {
    const sfxPath = path.join(SFX_DIR(), filename);
    if (fs.existsSync(sfxPath)) return sfxPath;

    const musicPath = path.join(MUSIC_DIR(), filename);
    if (fs.existsSync(musicPath)) return musicPath;

    return null;
}
