/**
 * Alibaba Voices for Qwen3-TTS-Flash
 * 
 * Reference: https://help.aliyun.com/zh/model-studio/developer-reference/qwen3-tts-flash
 */

import type { TTSVoice } from "./types";

/**
 * Available Alibaba TTS voices
 * Based on Qwen3-TTS-Flash voice list
 */
export const ALIBABA_VOICES: TTSVoice[] = [
    // 通用女声
    {
        id: "vc_female_shanshan",
        voiceType: "shanshan",
        name: "珊珊 - 温柔女声",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "general",
        ageGroup: "adult",
        tags: ["温柔", "知性", "清新"],
        description: "音色甜美，语调温和，适合客服、导航等场景"
    },
    {
        id: "vc_female_xiaoxue",
        voiceType: "xiaoxue",
        name: "小雪 - 活泼女声",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "general",
        ageGroup: "teen",
        tags: ["活泼", "可爱", "年轻"],
        description: "声音活泼可爱，富有朝气"
    },
    {
        id: "vc_female_zhixiaobai",
        voiceType: "zhixiaobai",
        name: "知小白 - 专业女声",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "general",
        ageGroup: "adult",
        tags: ["专业", "标准", "清晰"],
        description: "发音标准清晰，适合专业场景"
    },

    // 通用男声
    {
        id: "vc_male_qingxin",
        voiceType: "qingxin",
        name: "清新 - 年轻男声",
        gender: "male",
        language: "zh-CN",
        engine: "alibaba",
        category: "general",
        ageGroup: "adult",
        tags: ["清新", "阳光", "自然"],
        description: "声音清新自然，充满活力"
    },
    {
        id: "vc_male_yuer",
        voiceType: "yuer",
        name: "宇儿 - 沉稳男声",
        gender: "male",
        language: "zh-CN",
        engine: "alibaba",
        category: "general",
        ageGroup: "adult",
        tags: ["沉稳", "磁性", "成熟"],
        description: "音色沉稳，富有磁性"
    },

    // 情感音色
    {
        id: "vc_female_aijia",
        voiceType: "aijia",
        name: "艾佳 - 多情感女声",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "emotion",
        ageGroup: "adult",
        emotion: ["neutral", "happy", "sad", "angry"],
        tags: ["情感丰富", "表现力强"],
        description: "支持多种情感表达，适合有声书、故事讲述"
    },

    // 童声
    {
        id: "vc_child_tongtong",
        voiceType: "tongtong",
        name: "童童 - 儿童音色",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "child",
        ageGroup: "child",
        tags: ["童真", "可爱", "天真"],
        description: "儿童音色，适合儿童故事、教育内容"
    },

    // 方言音色
    {
        id: "vc_dialect_cantonese",
        voiceType: "yueyue",
        name: "粤粤 - 粤语音色",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "dialect",
        ageGroup: "adult",
        dialect: "粤语",
        tags: ["粤语", "港味"],
        description: "标准粤语发音"
    },
    {
        id: "vc_dialect_sichuanese",
        voiceType: "chuanchuan",
        name: "川川 - 四川话音色",
        gender: "female",
        language: "zh-CN",
        engine: "alibaba",
        category: "dialect",
        ageGroup: "adult",
        dialect: "四川话",
        tags: ["川味", "幽默"],
        description: "地道四川方言"
    },

    // 英文音色
    {
        id: "vc_english_emily",
        voiceType: "emily",
        name: "Emily - 美式英语",
        gender: "female",
        language: "en-US",
        engine: "alibaba",
        category: "english",
        ageGroup: "adult",
        tags: ["美式", "标准", "清晰"],
        description: "Standard American English accent"
    },
    {
        id: "vc_english_william",
        voiceType: "william",
        name: "William - 英式英语",
        gender: "male",
        language: "en-GB",
        engine: "alibaba",
        category: "english",
        ageGroup: "adult",
        tags: ["英式", "优雅", "绅士"],
        description: "British English accent"
    },
];

/**
 * Default Alibaba voice
 */
export const DEFAULT_ALIBABA_VOICE = "vc_female_zhixiaobai";

/**
 * Get Alibaba voice by ID
 */
export function getAlibabaVoice(voiceId: string): TTSVoice | undefined {
    return ALIBABA_VOICES.find(v => v.id === voiceId || v.voiceType === voiceId);
}

/**
 * Get voices by category
 */
export function getAlibabaVoicesByCategory(category: string): TTSVoice[] {
    return ALIBABA_VOICES.filter(v => v.category === category);
}
