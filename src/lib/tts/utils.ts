/**
 * Text validation utilities for TTS (Text-to-Speech) generation
 */

/**
 * Minimum number of Chinese characters required for TTS
 */
export const MIN_CHINESE_CHARS = 1;

/**
 * Minimum number of English characters required for TTS
 */
export const MIN_ENGLISH_CHARS = 2;

/**
 * Sound effect patterns that cannot be converted to speech
 */
const SOUND_EFFECT_PATTERNS: RegExp[] = [
    /^音效[：:]/,           // Sound effect labels
    /^[（(].*[）)]$/,       // Pure parenthetical (sound descriptions)
    /^无$/,                 // "None"
    /兹啦|嗡嗡|咔嚓|轰|砰/,  // Common onomatopoeia
];

export interface TextValidationResult {
    isValid: boolean;
    reason?: string;
}

/**
 * Check if text is speakable (suitable for TTS generation)
 * @param text - The text to validate
 * @returns boolean indicating if text can be converted to speech
 */
export function isSpeakableText(text: string | null | undefined): boolean {
    return validateSpeakableText(text).isValid;
}

/**
 * Validate text for TTS with detailed reason
 * @param text - The text to validate
 * @returns Validation result with isValid flag and optional reason
 */
export function validateSpeakableText(text: string | null | undefined): TextValidationResult {
    if (!text) {
        return { isValid: false, reason: "无文本内容" };
    }

    const trimmed = text.trim();

    // 1. Must have Chinese or English characters (not just punctuation)
    const hasContent = /[a-zA-Z\u4e00-\u9fa5]/.test(trimmed);
    if (!hasContent) {
        return { isValid: false, reason: "文本只包含标点符号" };
    }

    // 2. Minimum length check
    const chineseChars = (trimmed.match(/[\u4e00-\u9fa5]/g) || []).length;
    const englishChars = (trimmed.match(/[a-zA-Z]/g) || []).length;
    if (chineseChars < MIN_CHINESE_CHARS && englishChars < MIN_ENGLISH_CHARS) {
        return {
            isValid: false,
            reason: `文本太短（至少需要${MIN_CHINESE_CHARS}个汉字或${MIN_ENGLISH_CHARS}个英文字母）`
        };
    }

    // 3. Filter out sound effects and non-speakable content
    const isSoundEffect = SOUND_EFFECT_PATTERNS.some(pattern => pattern.test(trimmed));
    if (isSoundEffect) {
        return { isValid: false, reason: "音效描述无法转换为语音" };
    }

    return { isValid: true };
}

/**
 * Get the text to speak from panel dialogue or narration
 * Prioritizes narration if available, then dialogue
 */
export function getTextToSpeak(
    dialogue: string | null | undefined,
    narration: string | null | undefined
): string | null {
    return narration || dialogue || null;
}

/**
 * Sanitizes text for TTS generation by stripping metadata prefixes that shouldn't be spoken.
 * Specifically removes "CharacterName: " prefixes used for attribution.
 * 
 * @param text The raw text input (e.g. "Arthur: Hello world")
 * @returns The sanitized text for speech generation (e.g. "Hello world")
 */
export function sanitizeTextForTTS(text: string): string {
    let textToSpeak = text;
    // Match "Name:" or "Name：" followed by optional whitespace
    // We assume names don't contain colons
    const prefixMatch = textToSpeak.match(/^[^:：]+[:：]\s*/);

    if (prefixMatch) {
        textToSpeak = textToSpeak.substring(prefixMatch[0].length);
    }

    return textToSpeak;
}
