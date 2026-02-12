/**
 * Music Library
 * 
 * Centralized management of BGM tracks and sound effects.
 * Provides utilities for track lookup, validation, and registration.
 */

/**
 * Music track definition
 */
export interface MusicTrack {
    id: string;
    name: string;
    mood: string;
    filename: string;
    description?: string;
}

// ============================================================================
// Constants
// ============================================================================

/** Base path for music files relative to public directory */
export const MUSIC_BASE_PATH = '/music';

/** BGM file prefix pattern */
export const BGM_FILE_PREFIX = 'bgm_';

// ============================================================================
// BGM Library
// ============================================================================

export const BGM_LIBRARY: MusicTrack[] = [
    // Action / Epic
    { id: 'epic_01', name: 'Epic Battle', mood: 'action', filename: 'bgm_9539be0edea53801252c739cbfcf74aead1ef9abcc27a976e5a799396372ef2c.mp3', description: 'Intense orchestral battle music' },
    { id: 'epic_02', name: 'Heroic Rise', mood: 'action', filename: 'bgm_0be771851f8fe94fffd3764c903450953b6030656653958e7d2f8affb054ee2c.mp3', description: 'Uplifting heroic theme' },

    // Sad / Emotional
    { id: 'sad_01', name: 'Melancholy', mood: 'sad', filename: 'bgm_0f4d66c7ac4d22a0c3e90deb5fd8d39aa6f3ac5cf30ba21189f3c5299997cddb.mp3', description: 'Slow piano and strings' },
    { id: 'sad_02', name: 'Tears', mood: 'sad', filename: 'bgm_1d3cfa2b34a2d82a4a1903fb92e08f8c772da5f797c1524dca33699acf85b58f.mp3', description: 'Emotional violin solo' },

    // Suspense / Mystery
    { id: 'suspense_01', name: 'Dark Shadows', mood: 'suspense', filename: 'bgm_2c1be6497ac660d3a9079066d65ca7ddb64b10e67cf720f9e8c288a63d69dc06.mp3', description: 'Eerie atmospheric drone' },

    // Happy / Daily
    { id: 'daily_01', name: 'Sunny Day', mood: 'happy', filename: 'bgm_3fb8b0efaa483354c5cb402db5109a32953308cc1d03b0263fcc77a34b17229c.mp3', description: 'Lighthearted acoustic guitar' },

    // Calm
    { id: 'calm_01', name: 'Peaceful', mood: 'calm', filename: 'bgm_4ab562354d406e5bbd285326ea07e3dc8776081b2f73962b63bf881daab990b9.mp3', description: 'Gentle ambient texture' },
];

/**
 * Get full URL path for a music file
 * @param filename - The music filename
 * @returns Full URL path to the music file
 */
export function getMusicFilePath(filename: string): string {
    return `${MUSIC_BASE_PATH}/${filename}`;
}

/**
 * Get BGM track by ID
 * @param id - Track ID
 * @returns Music track or undefined if not found
 */
export function getBgmById(id: string): MusicTrack | undefined {
    return BGM_LIBRARY.find(track => track.id === id);
}

/**
 * Get all BGM tracks matching a specific mood
 * @param mood - Mood filter
 * @returns Array of matching tracks
 */
export function getBgmByMood(mood: string): MusicTrack[] {
    return BGM_LIBRARY.filter(track => track.mood === mood);
}

// ============================================================================
// Dynamic Track Registration (for generated tracks)
// ============================================================================

/**
 * Register a dynamically generated BGM track
 */
export function registerGeneratedBGM(
    trackId: string,
    mood: string,
    filename: string,
    name?: string
): MusicTrack {
    const track: MusicTrack = {
        id: trackId,
        name: name || `Generated BGM - ${mood}`,
        mood,
        filename,
        description: `AI-generated background music (${mood})`,
    };

    // Note: In a production system, you might want to persist this to a database
    // For now, we'll just return it - the caller can handle storage
    return track;
}

/**
 * Check if a track ID exists in the library (static or generated)
 * This is a helper to check if we need to generate or if it already exists
 */
export function trackExists(trackId: string): boolean {
    return BGM_LIBRARY.some(t => t.id === trackId);
}
