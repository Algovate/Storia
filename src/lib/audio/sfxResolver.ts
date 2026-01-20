/**
 * Unified Sound Effect Resolver
 * Resolves SFX file paths from library, completely independent of Suno generation
 * Supports both legacy musicLibrary and new enhanced sfxLibrary
 */

import path from "path";
import fs from "fs";
import { getRuntimeSfxById, getRuntimeCandidatesByType } from "@/lib/audio/sfxLibraryRuntime";

// Base directories for audio files
const MUSIC_DIR = () => path.join(process.cwd(), 'public/music');
const SFX_DIR = () => path.join(process.cwd(), 'public/sfx');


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

        // 1b. Try direct filename matching in SFX dir
        const localPath = path.join(sfxDir, `${trackId}.mp3`);
        if (fs.existsSync(localPath)) {
            console.log(`[SFXResolver] Found SFX by filename: ${trackId}.mp3`);
            return localPath;
        }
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
    return fs.existsSync(sfxPath);
}

/**
 * Get the full path for a sound effect file
 */
export function getSfxFilePath(filename: string): string | null {
    const sfxPath = path.join(SFX_DIR(), filename);
    if (fs.existsSync(sfxPath)) return sfxPath;

    return null;
}
