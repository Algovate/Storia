/**
 * TTS Prompt Builder
 * Converts VoiceConfig and emotion information into natural language prompts
 * for Gemini TTS API, following the guidance in docs/gemini-pro-tts.md
 */

import { VoiceConfig, Character } from '@/types/project';
import {
    EMOTION_PROMPT_MAP,
    IDENTITY_MAP,
    PROFESSION_VOICE_STYLE_MAP,
    PERSONALITY_TRAIT_MAP,
    STORY_ROLE_MAP,
    findInMap,
    findInMapBySubstring,
} from './ttsPromptMappings';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Speaker information for multi-speaker dialogue
 */
export interface SpeakerInfo {
    name: string;
    text: string;
    voiceConfig: VoiceConfig;
    emotion?: string | null;
    character?: Character | null;
}

// ============================================================================
// Helper Functions - VoiceConfig Conversion
// ============================================================================

/**
 * Convert speed parameter to natural language prompt
 */
export function convertSpeedToPrompt(speed?: 'slow' | 'normal' | 'fast'): string {
    switch (speed) {
        case 'slow':
            return 'Speak slowly';
        case 'fast':
            return 'Speak quickly';
        case 'normal':
        default:
            return 'Speak at normal pace';
    }
}

/**
 * Convert timbre parameter to natural language prompt
 */
export function convertTimbreToPrompt(timbre?: 'light' | 'thick'): string {
    switch (timbre) {
        case 'light':
            return 'in a light voice';
        case 'thick':
            return 'in a deep, thick voice';
        default:
            return '';
    }
}

/**
 * Convert emotion to natural language prompt
 * Maps common emotions to appropriate voice style descriptions
 */
export function convertEmotionToPrompt(emotion?: string | null): string {
    if (!emotion) return '';
    return findInMap(EMOTION_PROMPT_MAP, emotion);
}

/**
 * Apply speech habits to the prompt
 * Speech habits are described in natural language and can be incorporated into the prompt
 */
export function applySpeechHabitsToPrompt(speechHabits?: string): string {
    if (!speechHabits) return '';

    // If speech habits contain specific patterns, convert them to prompt instructions
    // For example: "喜欢用'嗯'开头" -> "Start with a thoughtful 'um'"
    if (speechHabits.includes('开头') || speechHabits.includes('开始')) {
        // Extract the habit word/phrase
        const match = speechHabits.match(/['"]([^'"]+)['"]/);
        if (match) {
            return `with a natural speech pattern starting with "${match[1]}"`;
        }
    }

    // For general speech habit descriptions, include them directly
    return `with the following speech characteristics: ${speechHabits}`;
}

// ============================================================================
// Helper Functions - Character Traits
// ============================================================================

/**
 * Build character identity prompt from gender and ageRange
 * Returns empty string if required fields are missing
 */
export function buildCharacterIdentityPrompt(character: Character): string {
    if (!character.gender || !character.ageRange) {
        return '';
    }

    const key = `${character.ageRange.toLowerCase()}-${character.gender.toLowerCase()}`;
    return IDENTITY_MAP[key] || '';
}

/**
 * Extract profession voice style from character
 * Priority: profession field > description extraction
 */
export function extractProfessionFromDescription(character: Character): string {
    // Priority 1: Use profession field if available
    if (character.profession) {
        const professionStyle = findInMap(PROFESSION_VOICE_STYLE_MAP, character.profession);
        if (professionStyle) {
            return professionStyle;
        }
        // Fallback: use profession name directly
        return `as a ${character.profession}`;
    }

    // Priority 2: Extract from description
    if (character.description) {
        return findInMapBySubstring(PROFESSION_VOICE_STYLE_MAP, character.description);
    }

    return '';
}

/**
 * Extract story role traits from character
 * Priority: storyRole field > isMain inference > description extraction
 */
export function extractStoryRoleTraits(character: Character): string {
    // Priority 1: Use storyRole field if available
    if (character.storyRole) {
        const roleStyle = findInMap(STORY_ROLE_MAP, character.storyRole);
        if (roleStyle) {
            return roleStyle;
        }
        // Fallback: use storyRole name directly
        return `As a ${character.storyRole}`;
    }

    // Priority 2: Infer from isMain
    if (character.isMain) {
        return 'As the protagonist';
    }

    // Priority 3: Extract from description
    if (character.description) {
        return findInMapBySubstring(STORY_ROLE_MAP, character.description);
    }

    return '';
}

/**
 * Convert personality description to voice traits
 * Tries exact match, then keyword matching, then uses description directly
 */
export function convertPersonalityToVoiceTraits(personality?: string | null): string {
    if (!personality) return '';

    // Try exact match first
    const exactMatch = findInMap(PERSONALITY_TRAIT_MAP, personality);
    if (exactMatch) {
        return `with a ${exactMatch} personality`;
    }

    // Try keyword matching - find all matching traits
    const personalityLower = personality.toLowerCase();
    const matchedTraits: string[] = [];
    
    for (const [key, value] of Object.entries(PERSONALITY_TRAIT_MAP)) {
        if (personalityLower.includes(key.toLowerCase())) {
            matchedTraits.push(value);
        }
    }

    if (matchedTraits.length > 0) {
        // Combine traits (limit to 2 to avoid overly long descriptions)
        const traits = matchedTraits.slice(0, 2).join(' and ');
        return `with a ${traits} personality`;
    }

    // Fallback: use personality description directly
    return `with the personality: ${personality}`;
}

/**
 * Build contextual voice traits combining all character features
 * Combines identity, profession, story role, personality, and scene mood
 */
export function buildContextualVoiceTraits(
    character: Character,
    sceneMood?: string | null
): string[] {
    const traits: string[] = [];

    // 1. Character identity (gender + ageRange)
    const identity = buildCharacterIdentityPrompt(character);
    if (identity) {
        traits.push(`As a ${identity}`);
    }

    // 2. Profession (from profession field or description)
    const profession = extractProfessionFromDescription(character);
    if (profession) {
        traits.push(profession);
    }

    // 3. Story role (from storyRole field, isMain, or description)
    const storyRole = extractStoryRoleTraits(character);
    if (storyRole) {
        traits.push(storyRole);
    }

    // 4. Personality (from personality field)
    const personality = convertPersonalityToVoiceTraits(character.personality);
    // Only include if it's a mapped trait, not a raw description
    if (personality && !personality.startsWith('with the personality:')) {
        traits.push(personality);
    }

    // 5. Scene mood influence (optional contextual adjustment)
    if (sceneMood) {
        const moodPrompt = convertEmotionToPrompt(sceneMood);
        if (moodPrompt) {
            traits.push(`influenced by the ${sceneMood} scene mood`);
        }
    }

    return traits;
}

// ============================================================================
// Helper Functions - Style Instructions
// ============================================================================

/**
 * Build style instruction parts from VoiceConfig
 * Note: emotion is handled separately to avoid duplication
 * @param voiceConfig - Voice configuration
 * @param skipSpeechHabits - Whether to skip speech habits (e.g., for narration where it's already included)
 */
function buildStyleInstructionParts(voiceConfig: VoiceConfig, skipSpeechHabits?: boolean): string[] {
    const parts: string[] = [];

    // Speed instruction (skip if normal pace)
    const speedPrompt = convertSpeedToPrompt(voiceConfig.speed);
    if (speedPrompt && speedPrompt !== 'Speak at normal pace') {
        parts.push(speedPrompt);
    }

    // Timbre instruction
    const timbrePrompt = convertTimbreToPrompt(voiceConfig.timbre);
    if (timbrePrompt) {
        parts.push(timbrePrompt);
    }

    // Speech habits (if enabled and not skipped)
    if (!skipSpeechHabits && voiceConfig.emotionVariation && voiceConfig.speechHabits) {
        const habitsPrompt = applySpeechHabitsToPrompt(voiceConfig.speechHabits);
        if (habitsPrompt) {
            parts.push(habitsPrompt);
        }
    }

    return parts;
}

/**
 * Build a complete TTS prompt from Character, VoiceConfig and emotion
 * Combines all style instructions including character identity, profession, story role, and personality
 * 
 * @param voiceConfig - Voice configuration object
 * @param text - Original text to be spoken
 * @param emotion - Emotion string (from panel or override)
 * @param character - Optional character object for richer voice traits
 * @param sceneMood - Optional scene mood for contextual adjustment
 * @param isNarration - Whether this is narration (uses narrator identity instead of character)
 * @returns Formatted prompt text with style instructions
 */
export function buildTTSPrompt(
    voiceConfig: VoiceConfig,
    text: string,
    emotion?: string | null,
    character?: Character | null,
    sceneMood?: string | null,
    isNarration?: boolean
): string {
    const parts: string[] = [];

    // Priority 1: Narration identity or Character identity
    if (isNarration) {
        // Narration uses narrator identity
        parts.push('As a narrator');
        
        // Add narration-specific style from speechHabits if available
        if (voiceConfig.speechHabits) {
            parts.push(voiceConfig.speechHabits);
        } else {
            // Default narration style
            parts.push('speak clearly and objectively, with a neutral tone');
        }
    } else if (character) {
        // Character dialogue uses character identity and contextual traits
        const contextualTraits = buildContextualVoiceTraits(character, sceneMood);
        parts.push(...contextualTraits);
    }

    // Priority 2: Emotion (for narration, usually calm or null)
    if (!isNarration || emotion) {
        const emotionPrompt = convertEmotionToPrompt(emotion);
        if (emotionPrompt) {
            parts.push(emotionPrompt);
        }
    }

    // Priority 3: VoiceConfig style instructions (speed, timbre)
    // For narration, skip speechHabits as it's already included above
    const styleParts = buildStyleInstructionParts(voiceConfig, isNarration);
    parts.push(...styleParts);

    // Build the final prompt
    if (parts.length > 0) {
        // Format: "As a [identity] [profession], [emotion] [speed] [timbre]: [text]"
        const instruction = parts.join(', ');
        return `${instruction}: "${text}"`;
    }

    // If no special instructions, return text as-is
    return text;
}

/**
 * Parse dialogue text to extract multiple speakers
 * Supports formats like:
 * - "Alice: Hello Bob: Hi"
 * - "Alice：你好 Bob：你好"
 * 
 * @param dialogue - Dialogue text with potential multiple speakers
 * @returns Array of { speaker, text } objects, or null if single speaker
 */
export function parseMultiSpeakerDialogue(dialogue: string): Array<{ speaker: string; text: string }> | null {
    // Match patterns like "Name: Text" or "Name：Text"
    const speakerPattern = /([^:：]+)[:：]\s*([^:：]+?)(?=\s+[^:：]+[:：]|$)/g;
    const matches: Array<{ speaker: string; text: string }> = [];
    let match;

    while ((match = speakerPattern.exec(dialogue)) !== null) {
        matches.push({
            speaker: match[1].trim(),
            text: match[2].trim(),
        });
    }

    // If we found multiple speakers, return them
    if (matches.length > 1) {
        return matches;
    }

    // If only one match or no matches, treat as single speaker
    return null;
}

// ============================================================================
// Main Functions - Prompt Building
// ============================================================================

/**
 * Build multi-speaker TTS prompt
 * Creates a formatted prompt for multi-speaker dialogue with individual style instructions
 * 
 * @param speakers - Array of speaker information with their voice configs and optional characters
 * @param sceneMood - Optional scene mood for contextual adjustment
 * @returns Formatted multi-speaker prompt with style instructions
 */
export function buildMultiSpeakerPrompt(
    speakers: SpeakerInfo[],
    sceneMood?: string | null
): string {
    const parts: string[] = [];

    for (const speaker of speakers) {
        // Build comprehensive style instruction for this speaker
        const styleParts: string[] = [];

        // Character contextual traits (identity, profession, story role, personality)
        if (speaker.character) {
            const contextualTraits = buildContextualVoiceTraits(speaker.character, sceneMood);
            styleParts.push(...contextualTraits);
        }

        // Emotion
        if (speaker.emotion) {
            const emotionPrompt = convertEmotionToPrompt(speaker.emotion);
            if (emotionPrompt) {
                styleParts.push(emotionPrompt);
            }
        }

        // VoiceConfig style (speed, timbre, habits)
        const configParts = buildStyleInstructionParts(speaker.voiceConfig, false);
        styleParts.push(...configParts);

        // Build the prompt for this speaker
        if (styleParts.length > 0) {
            const instruction = styleParts.join(', ');
            parts.push(`${speaker.name} (${instruction}): "${speaker.text}"`);
        } else {
            parts.push(`${speaker.name}: "${speaker.text}"`);
        }
    }

    return parts.join('\n\n');
}

/**
 * Build narration-specific TTS prompt
 * Creates a prompt optimized for narration/storytelling
 * 
 * @param voiceConfig - Voice configuration object for narration
 * @param text - Narration text to be spoken
 * @param sceneMood - Optional scene mood for contextual adjustment
 * @param narrationStyle - Optional narration style (objective, dramatic, warm, epic)
 * @returns Formatted narration prompt with style instructions
 */
export function buildNarrationPrompt(
    voiceConfig: VoiceConfig,
    text: string,
    sceneMood?: string | null,
    narrationStyle?: 'objective' | 'dramatic' | 'warm' | 'epic'
): string {
    const parts: string[] = [];
    
    // Narration identity
    const style = narrationStyle || 'objective';
    if (style === 'dramatic' || style === 'epic') {
        parts.push('As a storyteller');
    } else {
        parts.push('As a narrator');
    }
    
    // Narration style description
    const styleDescriptions: Record<string, string> = {
        objective: 'speak clearly and objectively, with a neutral tone',
        dramatic: 'speak dramatically and with emphasis',
        warm: 'speak warmly and gently',
        epic: 'speak with grandeur and authority',
    };
    parts.push(styleDescriptions[style] || styleDescriptions.objective);
    
    // Speed and timbre (if specified)
    const styleParts = buildStyleInstructionParts(voiceConfig);
    parts.push(...styleParts);
    
    // Build the final prompt
    if (parts.length > 0) {
        const instruction = parts.join(', ');
        return `${instruction}: "${text}"`;
    }
    
    return text;
}

