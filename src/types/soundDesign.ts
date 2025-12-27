export interface BgmTrackSpec {
    action: 'start' | 'stop' | 'continue';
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
