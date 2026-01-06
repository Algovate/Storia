export interface BgmTrackSpec {
    // - 'episode': Use episode-level BGM (default when episode has bgmConfig)
    // - 'override': Use panel-specific BGM
    // - 'silence': No BGM for this panel
    // - 'fade': Fade out episode BGM during this panel
    // - 'start'/'stop'/'continue': Legacy panel-level control
    action: 'start' | 'stop' | 'continue' | 'episode' | 'override' | 'silence' | 'fade';
    trackId?: string; // ID from library
    volume?: number;  // 0.0 to 1.0 (default 1.0)
    fadeDuration?: number; // seconds (default 1.0)
}

/**
 * @deprecated Use SoundEffectTrigger from @/types/episode instead
 * This interface uses startTime, but SoundEffectTrigger uses triggerTime for consistency
 */
export interface SoundEffectSpec {
    id: string; // Unique ID for this effect instance
    trackId: string; // ID from library
    startTime: number; // Offset from panel start (seconds) - deprecated, use triggerTime in SoundEffectTrigger
    volume?: number;
}

/**
 * @deprecated Use SoundDesignSpec from @/types/episode instead
 * This interface uses SoundEffectSpec[], but the episode type uses SoundEffectTrigger[]
 */
export interface SoundDesignSpec {
    voiceId?: string; // Specific voice override for this panel
    bgm?: BgmTrackSpec;
    /** @deprecated Use SoundEffectTrigger[] from @/types/episode instead */
    soundEffects?: SoundEffectSpec[];
}
