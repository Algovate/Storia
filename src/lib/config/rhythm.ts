/**
 * Rhythm configuration for comic panels
 * Based on PRD-0.5 Section 6.2 - 节奏标签
 * 
 * Rhythm tags control:
 * - Panel hold duration
 * - Editing pace
 * - Emotional flow
 */

// Rhythm tag definitions with default durations
export const RHYTHM_TAGS = [
    { value: "slow", label: "缓慢", defaultDuration: 12, icon: "🐢", description: "情感沉淀、回忆、独白" },
    { value: "normal", label: "正常", defaultDuration: 10, icon: "▶️", description: "标准叙事、对话场景" },
    { value: "fast", label: "快速", defaultDuration: 5, icon: "⚡", description: "动作、追逐、紧张" },
    { value: "dramatic", label: "戏剧性", defaultDuration: 8, icon: "🎭", description: "高潮、转折、揭示" },
    { value: "pause", label: "停顿", defaultDuration: 3, icon: "⏸️", description: "反应、过渡、静止" },
] as const;

export type RhythmTag = typeof RHYTHM_TAGS[number]["value"];

/**
 * Get recommended video duration based on rhythm tag
 * @param rhythmTag - The rhythm tag value
 * @returns Recommended duration in seconds
 */
export function getRecommendedDuration(rhythmTag: RhythmTag | string | null | undefined): number {
    const config = RHYTHM_TAGS.find(r => r.value === rhythmTag);
    return config?.defaultDuration ?? 10; // Default to normal pace
}

/**
 * Infer rhythm tag from video duration
 * Useful for backward compatibility with existing panels
 * @param duration - Duration in seconds
 * @returns Inferred rhythm tag
 */
export function inferRhythmFromDuration(duration: number): RhythmTag {
    if (duration <= 4) return "pause";
    if (duration <= 7) return "fast";
    if (duration <= 12) return "normal";
    if (duration <= 15) return "dramatic";
    return "slow";
}

/**
 * Get rhythm tag configuration
 * @param rhythmTag - The rhythm tag value
 * @returns Full rhythm configuration or undefined
 */
export function getRhythmConfig(rhythmTag: RhythmTag | string | null | undefined) {
    return RHYTHM_TAGS.find(r => r.value === rhythmTag);
}

/**
 * Check if a value is a valid rhythm tag
 * @param value - Value to check
 * @returns True if valid rhythm tag
 */
export function isValidRhythmTag(value: unknown): value is RhythmTag {
    return typeof value === "string" && RHYTHM_TAGS.some(r => r.value === value);
}

/**
 * Get default rhythm tag for a given emotion
 * Maps common emotions to appropriate rhythms
 * @param emotion - Character emotion
 * @returns Suggested rhythm tag
 */
export function suggestRhythmFromEmotion(emotion: string | null | undefined): RhythmTag {
    if (!emotion) return "normal";

    const emotionLower = emotion.toLowerCase();

    // Fast rhythms for intense emotions
    if (emotionLower.includes("angry") || emotionLower.includes("shocked") ||
        emotionLower.includes("scared") || emotionLower.includes("愤怒") ||
        emotionLower.includes("惊讶") || emotionLower.includes("恐惧")) {
        return "fast";
    }

    // Slow rhythms for contemplative emotions
    if (emotionLower.includes("sad") || emotionLower.includes("melancholy") ||
        emotionLower.includes("nostalgic") || emotionLower.includes("悲伤") ||
        emotionLower.includes("思念") || emotionLower.includes("回忆")) {
        return "slow";
    }

    // Dramatic for intense moments
    if (emotionLower.includes("determined") || emotionLower.includes("resolute") ||
        emotionLower.includes("triumphant") || emotionLower.includes("坚定") ||
        emotionLower.includes("震撼")) {
        return "dramatic";
    }

    // Pause for reactions
    if (emotionLower.includes("stunned") || emotionLower.includes("silent") ||
        emotionLower.includes("愣住") || emotionLower.includes("沉默")) {
        return "pause";
    }

    return "normal";
}

/**
 * Get rhythm tag display info for UI
 * @param rhythmTag - The rhythm tag value
 * @returns Display information
 */
export function getRhythmDisplayInfo(rhythmTag: RhythmTag | string | null | undefined): {
    label: string;
    icon: string;
    description: string;
} {
    const config = getRhythmConfig(rhythmTag);
    return {
        label: config?.label ?? "正常",
        icon: config?.icon ?? "▶️",
        description: config?.description ?? "标准叙事",
    };
}
