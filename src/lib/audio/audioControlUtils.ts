import { BGM_LIBRARY } from "@/lib/audio/bgm/library";
import type { SoundDesignSpec } from "@/types/episode";

/**
 * Get the current BGM select value from sound design spec
 */
export function getBgmSelectValue(spec: SoundDesignSpec): string {
    if (spec.bgm?.action === 'start') return spec.bgm.trackId || "";
    if (spec.bgm?.action === 'stop') return "STOP";
    return ""; // Continue previous
}

/**
 * Handle BGM change and return updated spec
 */
export function handleBgmChange(
    value: string,
    currentSpec: SoundDesignSpec
): SoundDesignSpec {
    const spec = { ...currentSpec };

    if (value === "") {
        // Continue previous BGM (no action)
        delete spec.bgm;
    } else if (value === "STOP") {
        // Stop BGM
        spec.bgm = { action: 'stop', mood: '' };
    } else {
        // Start new BGM track
        const track = BGM_LIBRARY.find(t => t.id === value);
        spec.bgm = {
            action: 'start',
            trackId: value,
            volume: 0.3,
            mood: track?.mood || 'calm'
        };
    }

    return spec;
}



/**
 * Serialize sound design spec to JSON string
 */
export function serializeSoundSpec(spec: SoundDesignSpec): string {
    return JSON.stringify(spec);
}
