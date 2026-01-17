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
// Sound Effects (SFX)
// ============================================================================

export interface SoundEffect {
    id: string;
    name: string;
    category: 'impact' | 'ambient' | 'foley';
    filename: string;
}

export const SFX_LIBRARY: SoundEffect[] = [
    // Impact sounds
    { id: 'impact_boom', name: 'Cinematic Boom', category: 'impact', filename: 'sfx_boom.mp3' },
    { id: 'impact_hit', name: 'Punch Hit', category: 'impact', filename: 'sfx_hit.mp3' },
    { id: 'impact_thud', name: 'Thud', category: 'impact', filename: 'sfx_thud.mp3' },
    { id: 'impact_crash', name: 'Crash', category: 'impact', filename: 'sfx_crash.mp3' },
    { id: 'impact_bang', name: 'Bang', category: 'impact', filename: 'sfx_bang.mp3' },

    // Explosion
    { id: 'explosion_01', name: 'Explosion', category: 'impact', filename: 'sfx_explosion.mp3' },

    // Movement sounds
    { id: 'whoosh_01', name: 'Whoosh', category: 'foley', filename: 'sfx_whoosh.mp3' },
    { id: 'swoosh_01', name: 'Swoosh', category: 'foley', filename: 'sfx_swoosh.mp3' },

    // Foley sounds
    { id: 'foley_footsteps', name: 'Footsteps', category: 'foley', filename: 'sfx_footsteps.mp3' },
    { id: 'foley_door', name: 'Door Open/Close', category: 'foley', filename: 'sfx_door.mp3' },

    // Material sounds
    { id: 'material_glass', name: 'Glass Breaking', category: 'impact', filename: 'sfx_glass.mp3' },
    { id: 'material_metal', name: 'Metal Clang', category: 'impact', filename: 'sfx_metal.mp3' },

    // Quick sounds
    { id: 'quick_pop', name: 'Pop', category: 'foley', filename: 'sfx_pop.mp3' },
    { id: 'quick_click', name: 'Click', category: 'foley', filename: 'sfx_click.mp3' },

    // Ambient sounds
    { id: 'ambient_rain', name: 'Rain', category: 'ambient', filename: 'sfx_rain.mp3' },
    { id: 'ambient_wind', name: 'Wind', category: 'ambient', filename: 'sfx_wind.mp3' },
    { id: 'ambient_fire', name: 'Fire Crackling', category: 'ambient', filename: 'sfx_fire.mp3' },
    { id: 'ambient_water', name: 'Water Flow', category: 'ambient', filename: 'sfx_water.mp3' },
    { id: 'ambient_electric', name: 'Electric Spark', category: 'ambient', filename: 'sfx_electric.mp3' },
    { id: 'ambient_splash', name: 'Splash', category: 'ambient', filename: 'sfx_splash.mp3' },
];

export function getSfxById(id: string): SoundEffect | undefined {
    return SFX_LIBRARY.find(sfx => sfx.id === id);
}

/**
 * Get default sound effect by type
 * Maps sound effect types to library entries
 */
export function getDefaultSFXByType(type: string): SoundEffect | undefined {
    const typeLower = type.toLowerCase();

    // Map type to library ID
    const typeMap: Record<string, string> = {
        'impact': 'impact_hit',
        'explosion': 'explosion_01',
        'whoosh': 'whoosh_01',
        'swoosh': 'swoosh_01',
        'thud': 'impact_thud',
        'crash': 'impact_crash',
        'bang': 'impact_bang',
        'pop': 'quick_pop',
        'click': 'quick_click',
        'footstep': 'foley_footsteps',
        'door': 'foley_door',
        'glass': 'material_glass',
        'metal': 'material_metal',
        'splash': 'ambient_splash',
        'wind': 'ambient_wind',
        'fire': 'ambient_fire',
        'water': 'ambient_water',
        'electric': 'ambient_electric',
    };

    const libraryId = typeMap[typeLower];
    if (!libraryId) return undefined;

    return getSfxById(libraryId);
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
 * Register a dynamically generated SFX track
 */
export function registerGeneratedSFX(
    trackId: string,
    type: string,
    filename: string,
    name?: string
): SoundEffect {
    const category = type.includes('impact') ? 'impact' :
        type.includes('ambient') ? 'ambient' :
            'foley';

    const sfx: SoundEffect = {
        id: trackId,
        name: name || `Generated SFX - ${type}`,
        category: category as 'impact' | 'ambient' | 'foley',
        filename,
    };

    // Note: In a production system, you might want to persist this to a database
    // For now, we'll just return it - the caller can handle storage
    return sfx;
}

/**
 * Check if a track ID exists in the library (static or generated)
 * This is a helper to check if we need to generate or if it already exists
 */
export function trackExists(trackId: string, type: 'bgm' | 'sfx'): boolean {
    if (type === 'bgm') {
        return BGM_LIBRARY.some(t => t.id === trackId);
    } else {
        return SFX_LIBRARY.some(s => s.id === trackId);
    }
}
