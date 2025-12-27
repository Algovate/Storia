/**
 * TTS Prompt Builder
 * Converts VoiceConfig and emotion information into natural language prompts
 * for Gemini TTS API, following the guidance in docs/gemini-pro-tts.md
 */

import { VoiceConfig, Character } from '@/types/project';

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
// Constants - Emotion Mapping
// ============================================================================

/**
 * Maps common emotions (both English and Chinese) to natural language descriptions
 */
const EMOTION_PROMPT_MAP: Readonly<Record<string, string>> = {
    // Positive emotions
    'excited': 'enthusiastically and energetically',
    'happy': 'cheerfully and joyfully',
    'joyful': 'joyfully and warmly',
    'cheerful': 'cheerfully',
    
    // Negative emotions
    'sad': 'slowly and somberly',
    'sorrowful': 'sorrowfully and with sadness',
    'angry': 'forcefully and with intensity',
    'furious': 'fiercely and angrily',
    
    // Neutral/calm emotions
    'calm': 'calmly and thoughtfully',
    'peaceful': 'peacefully and gently',
    'serious': 'seriously and solemnly',
    'thoughtful': 'thoughtfully',
    
    // Dramatic emotions
    'dramatic': 'dramatically',
    'intense': 'intensely',
    'mysterious': 'mysteriously and in a low voice',
    'suspenseful': 'in a suspenseful and tense manner',
    
    // Surprise
    'surprised': 'with surprise and astonishment',
    'shocked': 'with shock and disbelief',
    
    // Fear
    'fearful': 'fearfully and nervously',
    'anxious': 'anxiously',
    
    // Chinese emotion labels (common in the system)
    '兴奋': 'enthusiastically and energetically',
    '开心': 'cheerfully and joyfully',
    '悲伤': 'slowly and somberly',
    '愤怒': 'forcefully and with intensity',
    '平静': 'calmly and thoughtfully',
    '严肃': 'seriously and solemnly',
    '神秘': 'mysteriously and in a low voice',
    '紧张': 'in a tense and nervous manner',
    '惊讶': 'with surprise and astonishment',
};

// ============================================================================
// Constants - Character Identity Mapping
// ============================================================================

/**
 * Maps gender and ageRange combinations to identity descriptions
 */
const IDENTITY_MAP: Readonly<Record<string, string>> = {
    'child-male': 'young boy',
    'child-female': 'young girl',
    'teen-male': 'teenage boy',
    'teen-female': 'teenage girl',
    'adult-male': 'adult male',
    'adult-female': 'adult female',
    'elder-male': 'elderly man',
    'elder-female': 'elderly woman',
};

// ============================================================================
// Constants - Profession Mapping
// ============================================================================

/**
 * Maps professions to voice style descriptions
 */
const PROFESSION_VOICE_STYLE_MAP: Readonly<Record<string, string>> = {
    // Chinese professions
    '教师': 'speak in an authoritative and patient manner, as a teacher',
    '老师': 'speak in an authoritative and patient manner, as a teacher',
    '医生': 'speak professionally and calmly, as a doctor',
    '战士': 'speak with strength and determination, as a warrior',
    '魔法师': 'speak mysteriously and with wisdom, as a mage',
    '法师': 'speak mysteriously and with wisdom, as a mage',
    '商人': 'speak persuasively and smoothly, as a merchant',
    '学生': 'speak with youthful energy, as a student',
    '骑士': 'speak with honor and courage, as a knight',
    '盗贼': 'speak slyly and quickly, as a thief',
    '刺客': 'speak slyly and quickly, as a rogue',
    
    // English professions
    'teacher': 'speak in an authoritative and patient manner, as a teacher',
    'doctor': 'speak professionally and calmly, as a doctor',
    'warrior': 'speak with strength and determination, as a warrior',
    'mage': 'speak mysteriously and with wisdom, as a mage',
    'wizard': 'speak mysteriously and with wisdom, as a wizard',
    'merchant': 'speak persuasively and smoothly, as a merchant',
    'student': 'speak with youthful energy, as a student',
    'knight': 'speak with honor and courage, as a knight',
    'thief': 'speak slyly and quickly, as a thief',
    'rogue': 'speak slyly and quickly, as a rogue',
    'guard': 'speak with authority and vigilance, as a guard',
    'priest': 'speak with wisdom and compassion, as a priest',
    'noble': 'speak with elegance and refinement, as a noble',
};

// ============================================================================
// Constants - Personality Traits Mapping
// ============================================================================

/**
 * Maps personality trait keywords to voice descriptions
 */
const PERSONALITY_TRAIT_MAP: Readonly<Record<string, string>> = {
    // Chinese traits
    '活泼': 'lively and energetic',
    '沉稳': 'calm and composed',
    '温柔': 'gentle and warm',
    '严厉': 'stern and authoritative',
    '开朗': 'cheerful and outgoing',
    '内向': 'quiet and reserved',
    '勇敢': 'brave and courageous',
    '胆小': 'timid and cautious',
    '聪明': 'intelligent and articulate',
    '天真': 'innocent and naive',
    
    // English traits
    'lively': 'lively and energetic',
    'calm': 'calm and composed',
    'gentle': 'gentle and warm',
    'stern': 'stern and authoritative',
    'cheerful': 'cheerful and outgoing',
    'reserved': 'quiet and reserved',
    'brave': 'brave and courageous',
    'timid': 'timid and cautious',
    'intelligent': 'intelligent and articulate',
    'naive': 'innocent and naive',
};

// ============================================================================
// Constants - Story Role Mapping
// ============================================================================

/**
 * Maps story roles to voice descriptions
 */
const STORY_ROLE_MAP: Readonly<Record<string, string>> = {
    'protagonist': 'As the protagonist',
    'mentor': 'As a mentor figure',
    'antagonist': 'As an antagonist',
    'guardian': 'As a guardian',
    'companion': 'As a companion',
    '主角': 'As the protagonist',
    '导师': 'As a mentor figure',
    '反派': 'As an antagonist',
    '守护者': 'As a guardian',
    '伙伴': 'As a companion',
    '神秘': 'As a mysterious character',
    'mysterious': 'As a mysterious character',
};

// ============================================================================
// Utility Functions - Map Lookup
// ============================================================================

/**
 * Find a value in a map by case-insensitive key matching
 */
function findInMap(
    map: Record<string, string>,
    key: string,
    fallback?: string
): string {
    const keyLower = key.toLowerCase();
    
    // Try exact match first
    if (map[keyLower]) {
        return map[keyLower];
    }
    
    // Try original case
    if (map[key]) {
        return map[key];
    }
    
    // Try case-insensitive search in keys
    for (const [mapKey, value] of Object.entries(map)) {
        if (mapKey.toLowerCase() === keyLower) {
            return value;
        }
    }
    
    return fallback || '';
}

/**
 * Find a value in a map by checking if the search text contains any key
 */
function findInMapBySubstring(
    map: Record<string, string>,
    searchText: string
): string {
    if (!searchText) return '';
    
    const searchLower = searchText.toLowerCase();
    for (const [key, value] of Object.entries(map)) {
        if (searchLower.includes(key.toLowerCase())) {
            return value;
        }
    }
    
    return '';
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
 */
function buildStyleInstructionParts(voiceConfig: VoiceConfig): string[] {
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

    // Speech habits (if enabled)
    if (voiceConfig.emotionVariation && voiceConfig.speechHabits) {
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
 * @returns Formatted prompt text with style instructions
 */
export function buildTTSPrompt(
    voiceConfig: VoiceConfig,
    text: string,
    emotion?: string | null,
    character?: Character | null,
    sceneMood?: string | null
): string {
    const parts: string[] = [];

    // Priority 1: Character identity and contextual traits
    if (character) {
        const contextualTraits = buildContextualVoiceTraits(character, sceneMood);
        parts.push(...contextualTraits);
    }

    // Priority 2: Emotion
    const emotionPrompt = convertEmotionToPrompt(emotion);
    if (emotionPrompt) {
        parts.push(emotionPrompt);
    }

    // Priority 3: VoiceConfig style instructions (speed, timbre, habits)
    const styleParts = buildStyleInstructionParts(voiceConfig);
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
        const configParts = buildStyleInstructionParts(speaker.voiceConfig);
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

