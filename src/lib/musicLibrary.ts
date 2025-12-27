export interface MusicTrack {
    id: string;
    name: string;
    mood: string;
    filename: string;
    description?: string;
}

export const BGM_LIBRARY: MusicTrack[] = [
    // Action / Epic
    { id: 'epic_01', name: 'Epic Battle', mood: 'action', filename: 'epic_01.mp3', description: 'Intense orchestral battle music' },
    { id: 'epic_02', name: 'Heroic Rise', mood: 'action', filename: 'epic_02.mp3', description: 'Uplifting heroic theme' },

    // Sad / Emotional
    { id: 'sad_01', name: 'Melancholy', mood: 'sad', filename: 'sad_01.mp3', description: 'Slow piano and strings' },
    { id: 'sad_02', name: 'Tears', mood: 'sad', filename: 'sad_02.mp3', description: 'Emotional violin solo' },

    // Suspense / Mystery
    { id: 'suspense_01', name: 'Dark Shadows', mood: 'suspense', filename: 'suspense_01.mp3', description: 'Eerie atmospheric drone' },

    // Happy / Daily
    { id: 'daily_01', name: 'Sunny Day', mood: 'happy', filename: 'daily_01.mp3', description: 'Lighthearted acoustic guitar' },

    // Calm
    { id: 'calm_01', name: 'Peaceful', mood: 'calm', filename: 'calm_01.mp3', description: 'Gentle ambient texture' },
];

export function getBgmById(id: string): MusicTrack | undefined {
    return BGM_LIBRARY.find(track => track.id === id);
}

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
    { id: 'impact_boom', name: 'Cinematic Boom', category: 'impact', filename: 'sfx_boom.mp3' },
    { id: 'impact_hit', name: 'Punch Hit', category: 'impact', filename: 'sfx_hit.mp3' },
    { id: 'ambient_rain', name: 'Rain', category: 'ambient', filename: 'sfx_rain.mp3' },
    { id: 'ambient_wind', name: 'Wind', category: 'ambient', filename: 'sfx_wind.mp3' },
    { id: 'foley_footsteps', name: 'Footsteps', category: 'foley', filename: 'sfx_footsteps.mp3' },
];

export function getSfxById(id: string): SoundEffect | undefined {
    return SFX_LIBRARY.find(sfx => sfx.id === id);
}
