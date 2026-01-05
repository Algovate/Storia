/**
 * Story Templates and Genre Configurations
 */

export interface StoryGenre {
    id: string;
    label: string;
    emoji: string;
    promptHint: string;
    visualStyle: string;
}

export interface StoryLength {
    id: string;
    label: string;
    wordRange: [number, number];
    description: string;
}

/**
 * Story genre templates with AI prompt hints
 */
export const STORY_GENRES: StoryGenre[] = [
    {
        id: "suspense",
        label: "悬疑推理",
        emoji: "🔍",
        promptHint: "紧张悬念、线索铺垫、出人意料的转折、层层剥茧的真相揭示",
        visualStyle: "noir lighting, shadows, mysterious atmosphere, dramatic angles"
    },
    {
        id: "comedy",
        label: "轻松喜剧",
        emoji: "😄",
        promptHint: "幽默对白、反差萌、欢乐结局、生动的肢体语言和表情",
        visualStyle: "bright colors, exaggerated expressions, dynamic poses, warm lighting"
    },
    {
        id: "scifi",
        label: "科幻未来",
        emoji: "🚀",
        promptHint: "未来科技、太空探索、赛博朋克、人与AI的关系、星际冒险",
        visualStyle: "neon lights, futuristic architecture, holographic displays, sleek technology"
    },
    {
        id: "romance",
        label: "浪漫爱情",
        emoji: "💕",
        promptHint: "细腻情感、心动时刻、甜蜜互动、微妙的眼神交流",
        visualStyle: "soft lighting, warm tones, intimate framing, dreamy atmosphere"
    },
    {
        id: "action",
        label: "动作冒险",
        emoji: "⚔️",
        promptHint: "紧张打斗、追逐场面、英雄主义、险象环生的冒险",
        visualStyle: "dynamic motion, intense action poses, dramatic impact, cinematic staging"
    },
    {
        id: "horror",
        label: "惊悚恐怖",
        emoji: "👻",
        promptHint: "悬念氛围、心理恐惧、意外结局、不寒而栗的细节",
        visualStyle: "dark shadows, unsettling angles, eerie lighting, tension-building composition"
    },
];

/**
 * Story length presets
 */
export const STORY_LENGTHS: StoryLength[] = [
    {
        id: "micro",
        label: "微短片",
        wordRange: [200, 400],
        description: "15-30秒"
    },
    {
        id: "short",
        label: "短视频",
        wordRange: [400, 800],
        description: "30-60秒"
    },
    {
        id: "standard",
        label: "标准",
        wordRange: [800, 1500],
        description: "2-3分钟"
    },
];

/**
 * Get genre by ID
 */
export function getGenreById(id: string): StoryGenre | undefined {
    return STORY_GENRES.find(g => g.id === id);
}

/**
 * Get length by ID
 */
export function getLengthById(id: string): StoryLength | undefined {
    return STORY_LENGTHS.find(l => l.id === id);
}

/**
 * Template constraints from series story template
 */
export interface TemplateConstraints {
    structure?: string | null; // JSON
    requiredCharacters?: string | null; // JSON
    forbiddenElements?: string | null; // JSON
    toneGuidance?: string | null;
}

/**
 * Build enhanced prompt based on genre, length, and template constraints
 */
export function buildEnhancedPrompt(
    basePrompt: string,
    options?: {
        genre?: string;
        length?: string;
        representationType?: string;
        templateConstraints?: TemplateConstraints;
    }
): { systemPrompt: string; wordRange: [number, number] } {
    const genre = options?.genre ? getGenreById(options.genre) : undefined;
    const length = options?.length ? getLengthById(options.length) : getLengthById("standard");
    const wordRange = length?.wordRange || [800, 1500];

    let styleGuide = "";
    if (genre) {
        styleGuide = `
故事类型：${genre.label}
风格要求：${genre.promptHint}
视觉风格参考：${genre.visualStyle}`;
    }

    let representationGuide = "";
    if (options?.representationType) {
        const guides: Record<string, string> = {
            comic: "漫画风格叙事：注重分格构图，强调表情和动作的夸张性",
            realistic: "写实风格叙事：注重细节真实感，人物动作自然",
            anime: "动画风格叙事：注重dynamic poses和emotion表现",
            illustration: "插画风格叙事：注重氛围和色彩表现",
        };
        representationGuide = guides[options.representationType] || "";
    }

    // Build template constraints section
    let templateSection = "";
    const tc = options?.templateConstraints;
    if (tc) {
        const parts: string[] = [];

        if (tc.requiredCharacters) {
            try {
                const chars = JSON.parse(tc.requiredCharacters);
                if (Array.isArray(chars) && chars.length > 0) {
                    parts.push(`**必须出现的角色**：${chars.join("、")}`);
                }
            } catch { /* ignore */ }
        }

        if (tc.forbiddenElements) {
            try {
                const forbidden = JSON.parse(tc.forbiddenElements);
                if (Array.isArray(forbidden) && forbidden.length > 0) {
                    parts.push(`**禁止出现的元素**：${forbidden.join("、")}`);
                }
            } catch { /* ignore */ }
        }

        if (tc.structure) {
            try {
                const structure = JSON.parse(tc.structure);
                if (typeof structure === "object" && structure.description) {
                    parts.push(`**故事结构**：${structure.description}`);
                } else if (typeof structure === "string") {
                    parts.push(`**故事结构**：${structure}`);
                }
            } catch {
                if (typeof tc.structure === "string") {
                    parts.push(`**故事结构**：${tc.structure}`);
                }
            }
        }

        if (tc.toneGuidance) {
            parts.push(`**基调要求**：${tc.toneGuidance}`);
        }

        if (parts.length > 0) {
            templateSection = `\n\n【系列模板约束】\n${parts.join("\n")}`;
        }
    }

    const systemPrompt = `你是一个专业的创意写作助手。请根据用户的想法，创作一个引人入胜的短篇故事。

用户想法：${basePrompt}
${styleGuide}
${representationGuide ? `\n表现形式：${representationGuide}` : ""}${templateSection}

要求：
1. 故事结构完整（起承转合）
2. 描写生动，富有画面感（适合改编为分镜）
3. 篇幅：${wordRange[0]}-${wordRange[1]} 字
4. 包含生动的对话和具体的动作描写
5. 场景转换清晰，便于分镜拆解
6. 直接输出故事内容，不要标题，不要其他解释`;

    return { systemPrompt, wordRange };
}
