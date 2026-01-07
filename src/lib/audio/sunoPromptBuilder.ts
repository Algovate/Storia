/**
 * Suno API Prompt Builder
 * Builds prompts for BGM and SFX generation with style consistency
 */

import { BGMPlan, SoundEffectTrigger } from "@/types/episode";
import type { RepresentationType } from "@/lib/style/profiles";

// ============================================================================
// Style Mapping Constants
// ============================================================================

const DEFAULT_AUDIO_STYLE = "cinematic, orchestral";

const REPRESENTATION_AUDIO_MAP: Record<RepresentationType, string> = {
    comic: "illustrated, dynamic, stylized",
    live_action: "cinematic, realistic, natural",
    anime: "anime, energetic, expressive",
    illustration: "artistic, textured, atmospheric",
    three_d: "cinematic, polished, immersive",
};

const STYLE_PRESET_AUDIO_MAP: Record<string, string> = {
    action: "dynamic, intense, powerful",
    black_white: "minimal, tense, noir",
    light_color: "gentle, warm, light",
    american_comic: "bold, heroic, punchy",
    ink_wash: "soft, organic, calm",
    cinematic: "cinematic, epic, orchestral",
    documentary: "natural, understated",
    commercial: "clean, upbeat",
    vintage_film: "nostalgic, warm",
    shounen: "energetic, heroic",
    seinen: "mature, subdued",
    retro_90s: "retro, bright",
    ghibli_like: "warm, whimsical",
    watercolor: "soft, dreamy",
    oil_paint: "rich, dramatic",
    gouache: "bold, matte",
    flat_vector: "clean, simple",
    realistic_cgi: "cinematic, immersive",
    pixar_like: "playful, uplifting",
    low_poly: "simple, minimal",
    toy_plastic: "playful, bouncy",
};

// ============================================================================
// Style Mapping Functions
// ============================================================================

/**
 * Maps episode image style to audio style description
 */
function mapRepresentationTypeToAudioStyle(representationType?: RepresentationType): string {
    if (!representationType) return DEFAULT_AUDIO_STYLE;
    return REPRESENTATION_AUDIO_MAP[representationType] || DEFAULT_AUDIO_STYLE;
}

function mapStylePresetToAudioStyle(stylePreset: string | null | undefined): string {
    if (!stylePreset) return "";
    return STYLE_PRESET_AUDIO_MAP[stylePreset] || "";
}

/**
 * Extract episode audio style from episode settings
 */
export function extractEpisodeAudioStyle(episode: {
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
}): string {
    const baseStyle = mapRepresentationTypeToAudioStyle(episode.representationType);
    const presetStyle = mapStylePresetToAudioStyle(episode.stylePreset);

    const parts = [baseStyle];
    if (presetStyle) parts.push(presetStyle);
    if (episode.styleDetail) parts.push(episode.styleDetail);

    return parts.join(", ");
}

// ============================================================================
// BGM Prompt Building Constants
// ============================================================================

const BGM_MOOD_MAP: Record<string, string> = {
    "tense": "tense, suspenseful, dark atmosphere",
    "epic": "epic, heroic, uplifting, orchestral",
    "calm": "calm, peaceful, gentle, ambient",
    "sad": "sad, melancholic, emotional, slow",
    "mysterious": "mysterious, eerie, atmospheric, dark",
};

const DEFAULT_MOOD_DESCRIPTION = "calm, peaceful";

// ============================================================================
// BGM Prompt Building Functions
// ============================================================================

/**
 * Maps BGM mood to descriptive text
 */
function mapMoodToDescription(mood: string): string {
    return BGM_MOOD_MAP[mood.toLowerCase()] || DEFAULT_MOOD_DESCRIPTION;
}

/**
 * Build BPM description from range
 */
function buildBPMDescription(bpmRange?: [number, number]): string {
    if (!bpmRange) return "";
    const [min, max] = bpmRange;
    if (min === max) {
        return `${min} BPM`;
    }
    return `${min}-${max} BPM`;
}

/**
 * Build BGM prompt from BGMPlan
 */
export function buildBGMPrompt(
    bgmPlan: BGMPlan,
    episodeStyle?: string,
    sceneMood?: string | null
): string {
    const parts: string[] = [];

    // Add episode style prefix for consistency
    if (episodeStyle) {
        parts.push(episodeStyle);
    }

    // Add mood description
    const moodDesc = mapMoodToDescription(bgmPlan.mood);
    parts.push(moodDesc);

    // Add BPM range
    const bpmDesc = buildBPMDescription(bgmPlan.bpmRange);
    if (bpmDesc) {
        parts.push(bpmDesc);
    }

    // Add scene mood influence if available
    if (sceneMood && sceneMood !== bgmPlan.mood) {
        parts.push(`scene mood: ${sceneMood}`);
    }

    // Add type specification
    parts.push("background music");

    // Add consistency marker
    parts.push("consistent style");

    return parts.join(", ");
}

// ============================================================================
// SFX Prompt Building Constants
// ============================================================================

const SFX_TYPE_MAP: Record<string, string> = {
    "impact": "impact sound effect, punch, hit",
    "explosion": "explosion sound effect, boom, blast",
    "whoosh": "whoosh sound effect, air movement, swift",
    "swoosh": "swoosh sound effect, fast movement",
    "thud": "thud sound effect, heavy impact, dull",
    "crash": "crash sound effect, breaking, shattering",
    "bang": "bang sound effect, loud, sudden",
    "pop": "pop sound effect, quick, sharp",
    "click": "click sound effect, mechanical, precise",
    "footstep": "footstep sound effect, walking, foley",
    "door": "door sound effect, opening, closing",
    "glass": "glass sound effect, breaking, shattering",
    "metal": "metal sound effect, clanging, metallic",
    "splash": "splash sound effect, water, liquid",
    "wind": "wind sound effect, air, atmospheric",
    "fire": "fire sound effect, burning, crackling",
    "water": "water sound effect, flowing, liquid",
    "electric": "electric sound effect, spark, zap",
};

const INTENSITY_MAP: Record<string, string> = {
    "high": "powerful, intense, loud",
    "medium": "moderate, balanced",
    "low": "subtle, soft, quiet",
};

const DEFAULT_SFX_DESCRIPTION = "sound effect";
const DEFAULT_INTENSITY = "moderate";

// ============================================================================
// SFX Prompt Building Functions
// ============================================================================

/**
 * Maps SFX type to descriptive text
 */
function mapSFXTypeToDescription(type: string): string {
    return SFX_TYPE_MAP[type.toLowerCase()] || DEFAULT_SFX_DESCRIPTION;
}

/**
 * Maps intensity to descriptive text
 */
function mapIntensityToDescription(intensity?: string): string {
    return INTENSITY_MAP[intensity || "medium"] || DEFAULT_INTENSITY;
}

/**
 * Estimate duration for SFX based on type
 */
function estimateSFXDuration(type: string | undefined, intensity?: string): string {
    if (!type) {
        return "1 second";
    }

    // Short effects (impact, click, pop)
    const shortTypes = ["impact", "click", "pop", "bang"];
    if (shortTypes.includes(type.toLowerCase())) {
        return "0.5 seconds";
    }

    // Medium effects (explosion, crash, thud)
    const mediumTypes = ["explosion", "crash", "thud", "splash"];
    if (mediumTypes.includes(type.toLowerCase())) {
        return intensity === "high" ? "2 seconds" : "1 second";
    }

    // Long effects (wind, water, ambient)
    const longTypes = ["wind", "water", "fire", "electric"];
    if (longTypes.includes(type.toLowerCase())) {
        return "3-5 seconds";
    }

    // Default
    return "1 second";
}

/**
 * Build SFX prompt from SoundEffectTrigger
 */
export function buildSFXPrompt(
    sfxTrigger: SoundEffectTrigger,
    episodeStyle?: string
): string {
    const parts: string[] = [];

    // Add episode style prefix for consistency
    if (episodeStyle) {
        parts.push(episodeStyle);
    }

    // Add user description if available (Highest priority)
    if (sfxTrigger.description) {
        parts.push(sfxTrigger.description);
    }

    // Add type description (if valid type exists)
    if (sfxTrigger.type) {
        const typeDesc = mapSFXTypeToDescription(sfxTrigger.type);
        parts.push(typeDesc);
    }

    // Add intensity
    const intensityDesc = mapIntensityToDescription(sfxTrigger.intensity);
    parts.push(intensityDesc);

    // Add duration estimate
    const duration = estimateSFXDuration(sfxTrigger.type, sfxTrigger.intensity);
    parts.push(duration);

    // Add consistency marker
    parts.push("consistent style");

    return parts.join(", ");
}
