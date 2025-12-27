/**
 * TTS Prompt Mappings
 * Constants and utility functions for mapping character attributes and emotions
 * to natural language prompts for Gemini TTS
 */

// ============================================================================
// Constants - Emotion Mapping
// ============================================================================

/**
 * Maps common emotions (both English and Chinese) to natural language descriptions
 */
export const EMOTION_PROMPT_MAP: Readonly<Record<string, string>> = {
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
export const IDENTITY_MAP: Readonly<Record<string, string>> = {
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
export const PROFESSION_VOICE_STYLE_MAP: Readonly<Record<string, string>> = {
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
export const PERSONALITY_TRAIT_MAP: Readonly<Record<string, string>> = {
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
export const STORY_ROLE_MAP: Readonly<Record<string, string>> = {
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
export function findInMap(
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
export function findInMapBySubstring(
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

