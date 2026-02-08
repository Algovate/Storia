/**
 * MiniMax TTS Voice Registry
 * 
 * Available system voices for MiniMax TTS
 * https://platform.minimaxi.com/faq/system-voice-id
 */

import type { TTSVoice } from "./types";

/**
 * MiniMax System Voices
 * Note: This is a curated list of common voices. See MiniMax docs for full list.
 */
export const MINIMAX_VOICES: TTSVoice[] = [
    // Chinese Voices
    {
        id: "female-tianmei",
        name: "甜美女声",
        gender: "female",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["happy", "calm", "fluent"],
        description: "甜美温柔的中文女声",
    },
    {
        id: "female-shaonv",
        name: "少女音色",
        gender: "female",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["happy", "calm", "fluent"],
        description: "清新活泼的少女声音",
    },
    {
        id: "female-yujie",
        name: "御姐音色",
        gender: "female",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "成熟知性的女性声音",
    },
    {
        id: "female-chengshu",
        name: "成熟女性",
        gender: "female",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "稳重成熟的女性声音",
    },
    {
        id: "Chinese (Mandarin)_HK_Flight_Attendant",
        name: "港式空姐",
        gender: "female",
        language: "zh-HK",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "专业的港式普通话女声",
    },
    {
        id: "moss_audio_ce44fc67-7ce3-11f0-8de5-96e35d26fb85",
        name: "智能助手男声A",
        gender: "male",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "自然流畅的男声",
    },
    {
        id: "Chinese (Mandarin)_Reliable_Executive",
        name: "沉稳高管",
        gender: "male",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "沉稳可靠的中年男性高管",
    },
    {
        id: "Chinese (Mandarin)_News_Anchor",
        name: "新闻女声",
        gender: "female",
        language: "zh-CN",
        engine: "minimax",
        category: "narrator",
        emotion: ["calm", "fluent"],
        description: "专业播音腔中年女性",
    },
    {
        id: "moss_audio_aaa1346a-7ce7-11f0-8e61-2e6e3c7ee85d",
        name: "智能助手男声B",
        gender: "male",
        language: "zh-CN",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "清晰稳定的男声",
    },

    // English Voices
    {
        id: "English_Graceful_Lady",
        name: "优雅女士",
        gender: "female",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "优雅的英文女声",
    },
    {
        id: "English_Insightful_Speaker",
        name: "睿智演讲者",
        gender: "male",
        language: "en-US",
        engine: "minimax",
        category: "narrator",
        emotion: ["calm", "fluent"],
        description: "适合旁白的英文男声",
    },
    {
        id: "English_radiant_girl",
        name: "活力女孩",
        gender: "female",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["happy", "calm", "fluent"],
        description: "充满活力的英文女声",
    },
    {
        id: "English_Persuasive_Man",
        name: "说服力男声",
        gender: "male",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "富有说服力的英文男声",
    },
    {
        id: "moss_audio_6dc281eb-713c-11f0-a447-9613c873494c",
        name: "英文助手男声A",
        gender: "male",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "自然流畅的英文男声",
    },
    {
        id: "moss_audio_570551b1-735c-11f0-b236-0adeeecad052",
        name: "英文助手男声B",
        gender: "male",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "清晰稳定的英文男声",
    },
    {
        id: "moss_audio_ad5baf92-735f-11f0-8263-fe5a2fe98ec8",
        name: "英文助手女声",
        gender: "female",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "清晰自然的英文女声",
    },
    {
        id: "English_Lucky_Robot",
        name: "幸运机器人",
        gender: "male",
        language: "en-US",
        engine: "minimax",
        category: "general",
        emotion: ["calm"],
        description: "带有机器人特色的英文男声",
    },

    // Japanese Voices
    {
        id: "Japanese_Whisper_Belle",
        name: "日语轻语少女",
        gender: "female",
        language: "ja-JP",
        engine: "minimax",
        category: "general",
        emotion: ["calm"],
        description: "温柔的日文女声",
    },
    {
        id: "moss_audio_24875c4a-7be4-11f0-9359-4e72c55db738",
        name: "日语助手女声A",
        gender: "female",
        language: "ja-JP",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "标准日文女声",
    },
    {
        id: "moss_audio_7f4ee608-78ea-11f0-bb73-1e2a4cfcd245",
        name: "日语助手男声",
        gender: "male",
        language: "ja-JP",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "标准日文男声",
    },
    {
        id: "moss_audio_c1a6a3ac-7be6-11f0-8e8e-36b92fbb4f95",
        name: "日语助手女声B",
        gender: "female",
        language: "ja-JP",
        engine: "minimax",
        category: "general",
        emotion: ["calm", "fluent"],
        description: "自然日文女声",
    },
];

/**
 * Default MiniMax voice
 */
export const DEFAULT_MINIMAX_VOICE = "female-tianmei";

/**
 * Get MiniMax voice by ID
 */
export function getMinimaxVoice(voiceId: string): TTSVoice | undefined {
    return MINIMAX_VOICES.find(v => v.id === voiceId);
}
