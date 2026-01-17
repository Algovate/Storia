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
