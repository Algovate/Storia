export interface BgmTrackSpec {
    // - 'project': Use project-level BGM (default when project has bgmConfig)
    // - 'override': Use panel-specific BGM
    // - 'silence': No BGM for this panel
    // - 'fade': Fade out project BGM during this panel
    // - 'start'/'stop'/'continue': Legacy panel-level control
    action: 'start' | 'stop' | 'continue' | 'project' | 'override' | 'silence' | 'fade';
    trackId?: string; // ID from library
    volume?: number;  // 0.0 to 1.0 (default 1.0)
    fadeDuration?: number; // seconds (default 1.0)
}

export interface SoundEffectSpec {
    id: string; // Unique ID for this effect instance
    trackId: string; // ID from library
    startTime: number; // Offset from panel start (seconds)
    volume?: number;
}

export interface SoundDesignSpec {
    voiceId?: string; // Specific voice override for this panel
    bgm?: BgmTrackSpec;
    soundEffects?: SoundEffectSpec[];
}
