/**
 * Voice Parameter Recommendation
 * Intelligently recommends voice parameters (timbre, speed, emotionVariation, speechHabits)
 * based on character attributes (gender, ageRange, profession, storyRole, personality)
 */

import { Character, VoiceConfig } from '@/types/project';
import { getVoiceNameForCharacter } from './voiceRecommendation';
import { parseAIResponse, clamp, isValidEnum } from './ai/aiResponseParser';

// ============================================================================
// Constants - Profession Mappings
// ============================================================================

/**
 * Profession categories for voice parameter recommendations
 */
const PROFESSION_CATEGORIES = {
    lightVoice: [
        'student', 'thief', 'rogue', 'assassin', 'ninja',
        '学生', '盗贼', '刺客', '忍者'
    ],
    thickVoice: [
        'teacher', 'doctor', 'mage', 'wizard', 'knight', 'guard', 'priest', 'noble',
        '教师', '老师', '医生', '法师', '魔法师', '骑士', '守卫', '牧师', '贵族'
    ],
    fastSpeed: [
        'warrior', 'thief', 'rogue', 'assassin', 'knight',
        '战士', '盗贼', '刺客', '骑士'
    ],
    slowSpeed: [
        'mage', 'wizard', 'teacher', 'mentor', 'priest',
        '法师', '魔法师', '教师', '导师', '牧师'
    ],
    expressive: [
        'actor', 'performer', 'entertainer',
        '演员', '表演者'
    ],
    reserved: [
        'guard', 'soldier',
        '守卫', '士兵'
    ],
} as const;

/**
 * Personality trait keywords for voice parameter recommendations
 */
const PERSONALITY_TRAITS = {
    fast: [
        '活泼', 'lively', 'energetic', 'cheerful', '开朗', 'enthusiastic',
        'impulsive', 'impatient', 'quick'
    ],
    slow: [
        '沉稳', 'calm', 'composed', 'serious', '严肃', 'thoughtful',
        'patient', 'wise', 'gentle', '温柔'
    ],
    expressive: [
        '活泼', 'lively', 'expressive', 'emotional', '情绪化',
        'cheerful', '开朗', 'dramatic', 'passionate', '热情'
    ],
    reserved: [
        'reserved', 'quiet', '内向', 'calm', '沉稳', 'stoic'
    ],
} as const;

/**
 * Speech habit patterns by profession
 */
const PROFESSION_SPEECH_HABITS: Record<string, string> = {
    teacher: 'uses polite and encouraging language, often says "please" and "let\'s"',
    教师: 'uses polite and encouraging language, often says "please" and "let\'s"',
    老师: 'uses polite and encouraging language, often says "please" and "let\'s"',
    warrior: 'speaks briefly and directly, uses strong, decisive language',
    战士: 'speaks briefly and directly, uses strong, decisive language',
    knight: 'speaks briefly and directly, uses strong, decisive language',
    骑士: 'speaks briefly and directly, uses strong, decisive language',
    mage: 'speaks mysteriously, often uses phrases like "as it is written" or "as foretold"',
    wizard: 'speaks mysteriously, often uses phrases like "as it is written" or "as foretold"',
    法师: 'speaks mysteriously, often uses phrases like "as it is written" or "as foretold"',
    魔法师: 'speaks mysteriously, often uses phrases like "as it is written" or "as foretold"',
    merchant: 'speaks persuasively, uses smooth and flattering language',
    商人: 'speaks persuasively, uses smooth and flattering language',
    student: 'speaks with youthful energy, uses casual language',
    学生: 'speaks with youthful energy, uses casual language',
};

/**
 * Speech habit patterns by personality
 */
const PERSONALITY_SPEECH_HABITS: Record<string, string> = {
    reserved: 'speaks softly, often pauses before speaking',
    quiet: 'speaks softly, often pauses before speaking',
    内向: 'speaks softly, often pauses before speaking',
    shy: 'speaks softly, often pauses before speaking',
    lively: 'speaks enthusiastically, uses exclamations frequently',
    cheerful: 'speaks enthusiastically, uses exclamations frequently',
    活泼: 'speaks enthusiastically, uses exclamations frequently',
    开朗: 'speaks enthusiastically, uses exclamations frequently',
    gentle: 'speaks gently and warmly, uses comforting language',
    warm: 'speaks gently and warmly, uses comforting language',
    温柔: 'speaks gently and warmly, uses comforting language',
    stern: 'speaks authoritatively, uses commanding tone',
    strict: 'speaks authoritatively, uses commanding tone',
    严厉: 'speaks authoritatively, uses commanding tone',
};

/**
 * Speech habit patterns by story role
 */
const STORY_ROLE_SPEECH_HABITS: Record<string, string> = {
    mentor: 'speaks with wisdom, often uses proverbs or philosophical phrases',
    导师: 'speaks with wisdom, often uses proverbs or philosophical phrases',
    mysterious: 'speaks cryptically, often leaves sentences unfinished',
    神秘: 'speaks cryptically, often leaves sentences unfinished',
};

// ============================================================================
// Helper Functions
// ============================================================================

// ============================================================================
// Helper Functions - Matching Utilities
// ============================================================================

/**
 * Check if a profession matches any in the given list (case-insensitive)
 */
function matchesProfession(
    profession: string | null | undefined,
    professionList: readonly string[]
): boolean {
    if (!profession) return false;
    const professionLower = profession.toLowerCase();
    return professionList.some(p => professionLower.includes(p.toLowerCase()));
}

/**
 * Check if text contains any of the given keywords (case-insensitive)
 */
function containsKeywords(
    text: string | null | undefined,
    keywords: readonly string[]
): boolean {
    if (!text) return false;
    const textLower = text.toLowerCase();
    return keywords.some(keyword => textLower.includes(keyword.toLowerCase()));
}

/**
 * Find speech habit from a map by checking if the key is contained in the text
 */
function findSpeechHabit(
    text: string | null | undefined,
    habitMap: Record<string, string>
): string | undefined {
    if (!text) return undefined;
    const textLower = text.toLowerCase();
    for (const [key, value] of Object.entries(habitMap)) {
        if (textLower.includes(key.toLowerCase())) {
            return value;
        }
    }
    return undefined;
}

// ============================================================================
// Recommendation Functions
// ============================================================================

/**
 * Recommend timbre (voice thickness) based on character attributes
 * Priority: gender + ageRange > profession > undefined (use system default)
 */
export function recommendTimbre(character: Character): 'light' | 'thick' | undefined {
    // 1. Based on gender + ageRange
    if (character.gender && character.ageRange) {
        const key = `${character.ageRange.toLowerCase()}-${character.gender.toLowerCase()}`;

        // Young females tend to have lighter voices
        if (['child-female', 'teen-female'].includes(key)) {
            return 'light';
        }

        // Adult/elderly males tend to have thicker voices
        if (['adult-male', 'elder-male'].includes(key)) {
            return 'thick';
        }

        // Adult females: can be either, but slightly lean towards light
        if (key === 'adult-female') {
            // Check profession to refine
            if (matchesProfession(character.profession, PROFESSION_CATEGORIES.thickVoice)) {
                return 'thick';
            }
            return 'light';
        }

        // Elderly females: can be either, but slightly lean towards thick
        if (key === 'elder-female') {
            return 'thick';
        }
    }

    // 2. Based on profession
    if (character.profession) {
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.lightVoice)) {
            return 'light';
        }
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.thickVoice)) {
            return 'thick';
        }
    }

    // 3. Default: don't recommend (let system use default)
    return undefined;
}

/**
 * Recommend speed based on character attributes and scene mood
 * Priority: personality > profession > storyRole > normal (default)
 */
export function recommendSpeed(
    character: Character,
    sceneMood?: string | null
): 'slow' | 'normal' | 'fast' | undefined {
    // 1. Based on personality
    if (character.personality) {
        if (containsKeywords(character.personality, PERSONALITY_TRAITS.fast)) {
            return 'fast';
        }
        if (containsKeywords(character.personality, PERSONALITY_TRAITS.slow)) {
            return 'slow';
        }
    }

    // 2. Based on profession
    if (character.profession) {
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.fastSpeed)) {
            return 'fast';
        }
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.slowSpeed)) {
            return 'slow';
        }
    }

    // 3. Based on storyRole
    if (character.storyRole) {
        const roleLower = character.storyRole.toLowerCase();
        if (roleLower.includes('mentor') || roleLower.includes('导师')) {
            return 'slow'; // Mentors speak slowly and thoughtfully
        }
        if (roleLower.includes('antagonist') || roleLower.includes('反派')) {
            // Antagonists might speak fast (tense) or slow (menacing)
            // Default to normal, but can be overridden by personality
            return undefined;
        }
    }

    // 4. Scene mood influence (optional, subtle adjustment)
    if (sceneMood) {
        const moodLower = sceneMood.toLowerCase();
        if (moodLower.includes('紧张') || moodLower.includes('tense')) {
            // In tense scenes, might speak faster
            return 'fast';
        }
        if (moodLower.includes('平静') || moodLower.includes('calm')) {
            // In calm scenes, might speak slower
            return 'slow';
        }
    }

    // 5. Default: normal pace
    return 'normal';
}

/**
 * Recommend emotionVariation based on character attributes
 * Returns true if character should have emotional variation in speech
 */
export function recommendEmotionVariation(character: Character): boolean {
    // 1. Based on personality
    if (character.personality) {
        if (containsKeywords(character.personality, PERSONALITY_TRAITS.expressive)) {
            return true;
        }
        if (containsKeywords(character.personality, PERSONALITY_TRAITS.reserved)) {
            return false;
        }
    }

    // 2. Based on storyRole
    if (character.storyRole) {
        const roleLower = character.storyRole.toLowerCase();
        // Protagonists usually need more emotion variation
        if (roleLower.includes('protagonist') || roleLower.includes('主角')) {
            return true;
        }
        // Mentors might have less variation (more stable)
        if (roleLower.includes('mentor') || roleLower.includes('导师')) {
            return false;
        }
    }

    // 3. Based on isMain (main characters need more variation)
    if (character.isMain) {
        return true;
    }

    // 4. Based on profession
    if (character.profession) {
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.expressive)) {
            return true;
        }
        if (matchesProfession(character.profession, PROFESSION_CATEGORIES.reserved)) {
            return false;
        }
    }

    // 5. Default: true (most characters benefit from emotion variation)
    return true;
}

/**
 * Recommend speechHabits based on character attributes
 * Returns a string describing speech habits, or undefined if none
 */
export function recommendSpeechHabits(character: Character): string | undefined {
    const habits: string[] = [];

    // 1. Based on profession
    if (character.profession) {
        const professionHabit = findSpeechHabit(character.profession, PROFESSION_SPEECH_HABITS);
        if (professionHabit) {
            habits.push(professionHabit);
        }
    }

    // 2. Based on personality
    if (character.personality) {
        const personalityHabit = findSpeechHabit(character.personality, PERSONALITY_SPEECH_HABITS);
        if (personalityHabit) {
            habits.push(personalityHabit);
        }
    }

    // 3. Based on storyRole
    if (character.storyRole) {
        const roleHabit = findSpeechHabit(character.storyRole, STORY_ROLE_SPEECH_HABITS);
        if (roleHabit) {
            habits.push(roleHabit);
        }
    }

    // Return combined habits or undefined
    return habits.length > 0 ? habits.join(', ') : undefined;
}

/**
 * Recommend voice parameters for a character, only filling in missing parameters
 * Priority: existing config > recommendations > undefined (system default)
 * 
 * @param character - Character object with attributes
 * @param baseConfig - Existing voice config (may be incomplete)
 * @param sceneMood - Optional scene mood for contextual adjustment
 * @returns Complete voice config with recommended parameters filled in
 */
/**
 * Analyze dialogue content to recommend voice parameters
 */
export async function analyzeDialogueForVoiceParams(
    dialogue: string,
    character: Character,
    emotion: string | null
): Promise<Partial<VoiceConfig> & { confidence: number; reasoning: string }> {
    const { getGeminiClient, MODEL_CONFIG } = await import("@/lib/geminiConfig");

    const prompt = `你是一位专业的语音参数分析师。分析这段对话，推荐语音参数。

## 对话内容
${dialogue}

## 角色信息
- 姓名: ${character.name}
- 性别: ${character.gender || "未指定"}
- 年龄范围: ${character.ageRange || "未指定"}
- 职业: ${character.profession || "未指定"}
- 性格: ${character.personality || "未指定"}
- 当前情绪: ${emotion || "未指定"}

## 分析任务
请分析对话内容，推荐以下语音参数：

1. **情绪强度分析**:
   - 从对话内容判断情绪强度（平静/中等/强烈）
   - 推荐 emotionVariation: true/false
   - 推荐 speed: slow/normal/fast

2. **语速暗示分析**:
   - 分析标点符号使用（感叹号、问号、省略号）
   - 分析句子长度和结构
   - 推荐 speed: slow/normal/fast

3. **角色特征分析**:
   - 结合角色属性（年龄、职业、性格）
   - 推荐 timbre: light/thick
   - 推荐 speechHabits（如果有明显特征）

4. **对话场景分析**:
   - 判断对话场景：正式/非正式、紧张/轻松
   - 影响 speed 和 emotionVariation

## 输出要求
返回 JSON 格式：
{
  "timbre": "light" | "thick" | null,
  "speed": "slow" | "normal" | "fast" | null,
  "emotionVariation": true | false | null,
  "speechHabits": "说话习惯描述" | null,
  "confidence": 0.0-1.0 (置信度),
  "reasoning": "详细说明推理逻辑"
}

只返回 JSON，不要其他文字。`;

    try {
        const { getGeminiClient, MODEL_CONFIG, buildContentArray } = await import("@/lib/geminiConfig");
        const client = getGeminiClient();
        const contents = buildContentArray(prompt);
        const response = await client.models.generateContent({
            model: MODEL_CONFIG.videoAnalysis,
            contents,
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "";

        const validTimbres = ["light", "thick"] as const;
        const validSpeeds = ["slow", "normal", "fast"] as const;

        const parsed = parseAIResponse<Partial<VoiceConfig> & { confidence?: number; reasoning?: string }>(
            text,
            {},
            (val): val is Partial<VoiceConfig> & { confidence?: number; reasoning?: string } =>
                typeof val === 'object' && val !== null
        );

        const result: Partial<VoiceConfig> & { confidence: number; reasoning: string } = {
            timbre: parsed.timbre === null || isValidEnum(parsed.timbre, validTimbres)
                ? (parsed.timbre || undefined)
                : undefined,
            speed: parsed.speed === null || isValidEnum(parsed.speed, validSpeeds)
                ? (parsed.speed || undefined)
                : undefined,
            emotionVariation: typeof parsed.emotionVariation === 'boolean'
                ? parsed.emotionVariation
                : parsed.emotionVariation ?? undefined,
            speechHabits: typeof parsed.speechHabits === 'string' ? parsed.speechHabits : undefined,
            confidence: clamp(parsed.confidence ?? 0.7, 0.0, 1.0),
            reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : "对话分析解析失败，使用默认值"
        };

        return result;
    } catch (error) {
        console.error("Dialogue voice parameter analysis failed:", error);
        return {
            confidence: 0.0,
            reasoning: `对话分析失败: ${error instanceof Error ? error.message : "未知错误"}`
        };
    }
}

export function recommendVoiceParameters(
    character: Character,
    baseConfig: VoiceConfig,
    sceneMood?: string | null
): VoiceConfig {
    const recommended: VoiceConfig = {
        ...baseConfig,
    };

    // Ensure voiceId is set (use existing recommendation logic)
    if (!recommended.voiceId) {
        recommended.voiceId = getVoiceNameForCharacter(character);
    }

    // Recommend timbre if not set
    if (!recommended.timbre) {
        const recommendedTimbre = recommendTimbre(character);
        if (recommendedTimbre) {
            recommended.timbre = recommendedTimbre;
        }
    }

    // Recommend speed if not set
    if (!recommended.speed) {
        const recommendedSpeed = recommendSpeed(character, sceneMood);
        if (recommendedSpeed) {
            recommended.speed = recommendedSpeed;
        }
    }

    // Recommend emotionVariation if not set
    if (recommended.emotionVariation === undefined) {
        recommended.emotionVariation = recommendEmotionVariation(character);
    }

    // Recommend speechHabits if not set
    if (!recommended.speechHabits) {
        const recommendedHabits = recommendSpeechHabits(character);
        if (recommendedHabits) {
            recommended.speechHabits = recommendedHabits;
        }
    }

    return recommended;
}

