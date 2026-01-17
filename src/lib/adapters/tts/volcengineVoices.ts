/**
 * Volcengine TTS Voice Definitions
 * 火山引擎豆包大模型语音合成音色列表（精选版）
 * 
 * Reference: https://www.volcengine.com/docs/6561/1257544
 * 
 * 精选约50种常用音色，支持：
 * - 分类筛选 (通用/多情感/角色扮演/旁白/童声/方言/英文)
 * - 智能匹配 (根据角色性别/年龄/性格推荐)
 * - 情感控制 (多情感音色支持)
 */

import type { TTSVoice, VoiceCategory } from "./types";

// ============================================================================
// Voice Category Labels (中文标签)
// ============================================================================
export const VOICE_CATEGORY_LABELS: Record<VoiceCategory, string> = {
    general: "通用场景",
    emotion: "多情感",
    roleplay: "角色扮演",
    narrator: "旁白解说",
    child: "童声",
    dialect: "方言口音",
    english: "英文音色",
};

// ============================================================================
// Curated Voice List (~50 voices)
// ============================================================================
export const VOLCENGINE_VOICES: TTSVoice[] = [
    // ===== 通用场景 (10 voices) =====
    {
        id: "vc_cancan",
        name: "灿灿",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_cancan_mars_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["活泼", "青春", "甜美", "清晰"],
        description: "活力女声，适合年轻活泼的角色",
    },
    {
        id: "vc_shuangkuaisisi",
        name: "爽快思思",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_shuangkuaisisi_moon_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["爽朗", "自信", "清晰", "干练"],
        description: "爽朗女声，适合自信干练的角色",
    },
    {
        id: "vc_wennuanahu",
        name: "温暖阿虎",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_wennuanahu_moon_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["温暖", "亲切", "可靠", "暖心"],
        description: "暖心男声，适合温暖可靠的角色",
    },
    {
        id: "vc_shaonianzixin",
        name: "少年梓辛",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_shaonianzixin_moon_bigtts",
        category: "general",
        ageGroup: "teen",
        tags: ["少年", "清澈", "阳光", "青春"],
        description: "少年音，适合青少年角色",
    },
    {
        id: "vc_linjiananhai",
        name: "邻家男孩",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_linjiananhai_moon_bigtts",
        category: "general",
        ageGroup: "teen",
        tags: ["邻家", "亲切", "自然", "青春"],
        description: "邻家男孩音，适合普通青年角色",
    },
    {
        id: "vc_linjianvhai",
        name: "邻家女孩",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_linjianvhai_moon_bigtts",
        category: "general",
        ageGroup: "teen",
        tags: ["邻家", "亲切", "自然", "甜美"],
        description: "邻家女孩音，适合普通少女角色",
    },
    {
        id: "vc_yuanboxiaoshu",
        name: "渊博小叔",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_yuanboxiaoshu_moon_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["成熟", "稳重", "知性", "渊博"],
        description: "成熟男声，适合知性成熟的角色",
    },
    {
        id: "vc_qingxinnvsheng",
        name: "清新女声",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_qingxinnvsheng_mars_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["清新", "自然", "温和", "舒适"],
        description: "清新女声，适合温和自然的角色",
    },
    {
        id: "vc_zhixingnvsheng",
        name: "知性女声",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_zhixingnvsheng_mars_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["知性", "优雅", "成熟", "稳重"],
        description: "知性女声，适合优雅成熟的角色",
    },
    {
        id: "vc_yangguangqingnian",
        name: "阳光青年",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_yangguangqingnian_moon_bigtts",
        category: "general",
        ageGroup: "adult",
        tags: ["阳光", "开朗", "活力", "青春"],
        description: "阳光男声，适合开朗活力的角色",
    },

    // ===== 多情感音色 (8 voices) =====
    {
        id: "vc_gaolengyujie_emo",
        name: "高冷御姐 (多情感)",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_gaolengyujie_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["高冷", "御姐", "成熟", "强势"],
        emotion: ["happy", "sad", "angry", "surprised", "fear", "hate", "excited", "coldness", "neutral"],
        description: "高冷御姐音，支持9种情感",
    },
    {
        id: "vc_lengkugege_emo",
        name: "冷酷哥哥 (多情感)",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_lengkugege_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["冷酷", "帅气", "成熟", "深沉"],
        emotion: ["angry", "coldness", "fear", "happy", "hate", "neutral", "sad", "depressed"],
        description: "冷酷哥哥音，支持8种情感",
    },
    {
        id: "vc_aojiaobazong_emo",
        name: "傲娇霸总 (多情感)",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_aojiaobazong_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["傲娇", "霸道", "总裁", "强势"],
        emotion: ["neutral", "happy", "angry", "hate"],
        description: "霸道总裁音，支持4种情感",
    },
    {
        id: "vc_tianxinxiaomei_emo",
        name: "甜心小美 (多情感)",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_tianxinxiaomei_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "teen",
        tags: ["甜美", "可爱", "少女", "活泼"],
        emotion: ["sad", "fear", "hate", "neutral"],
        description: "甜心少女音，支持4种情感",
    },
    {
        id: "vc_yangguangqingnian_emo",
        name: "阳光青年 (多情感)",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_yangguangqingnian_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["阳光", "开朗", "青年", "活力"],
        emotion: ["happy", "sad", "angry", "fear", "excited", "coldness", "neutral"],
        description: "阳光青年音，支持7种情感",
    },
    {
        id: "vc_roumeinvyou_emo",
        name: "柔美女友 (多情感)",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_roumeinvyou_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["柔美", "温柔", "女友", "甜美"],
        emotion: ["happy", "sad", "angry", "surprised", "fear", "hate", "excited", "coldness", "neutral"],
        description: "柔美女友音，支持9种情感",
    },
    {
        id: "vc_junlangnanyou_emo",
        name: "俊朗男友 (多情感)",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_junlangnanyou_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["俊朗", "帅气", "男友", "温柔"],
        emotion: ["happy", "sad", "angry", "surprised", "fear", "neutral"],
        description: "俊朗男友音，支持6种情感",
    },
    {
        id: "vc_shenyeboke_emo",
        name: "深夜播客 (多情感)",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_shenyeboke_emo_v2_mars_bigtts",
        category: "emotion",
        ageGroup: "adult",
        tags: ["深沉", "磁性", "播客", "治愈"],
        emotion: ["surprised", "sad", "neutral", "hate", "happy", "fear", "excited", "depressed", "coldness", "angry"],
        description: "深夜播客音，支持10种情感，适合旁白",
    },

    // ===== 角色扮演 (12 voices) =====
    {
        id: "vc_badaozongcai",
        name: "霸道总裁",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_badaozongcai_v1_tob",
        category: "roleplay",
        ageGroup: "adult",
        tags: ["霸道", "总裁", "强势", "成熟"],
        description: "霸道总裁音，适合强势成功人士",
    },
    {
        id: "vc_wenrounanyou",
        name: "温柔男友",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_wenrounanyou_tob",
        category: "roleplay",
        ageGroup: "adult",
        tags: ["温柔", "体贴", "男友", "暖心"],
        description: "温柔男友音，适合体贴暖心角色",
    },
    {
        id: "vc_bingjiaoshaonian",
        name: "病娇少年",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_bingjiaoshaonian_tob",
        category: "roleplay",
        ageGroup: "teen",
        tags: ["病娇", "少年", "偏执", "阴郁"],
        description: "病娇少年音，适合偏执型角色",
    },
    {
        id: "vc_gaolengyujie",
        name: "高冷御姐",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_gaolengyujie_moon_bigtts",
        category: "roleplay",
        ageGroup: "adult",
        tags: ["高冷", "御姐", "成熟", "强势"],
        description: "高冷御姐音，适合强势女性",
    },
    {
        id: "vc_tiaopigongzhu",
        name: "调皮公主",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_female_tiaopigongzhu_tob",
        category: "roleplay",
        ageGroup: "teen",
        tags: ["调皮", "公主", "可爱", "活泼"],
        description: "调皮公主音，适合活泼可爱角色",
    },
    {
        id: "vc_keainvsheng",
        name: "可爱女生",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_female_keainvsheng_tob",
        category: "roleplay",
        ageGroup: "teen",
        tags: ["可爱", "甜美", "少女", "萌"],
        description: "可爱女生音，适合萌系角色",
    },
    {
        id: "vc_shuanglangshaonian",
        name: "爽朗少年",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_shuanglangshaonian_tob",
        category: "roleplay",
        ageGroup: "teen",
        tags: ["爽朗", "少年", "阳光", "热血"],
        description: "爽朗少年音，适合热血主角",
    },
    {
        id: "vc_tiancaitongzhuo",
        name: "天才同桌",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_tiancaitongzhuo_tob",
        category: "roleplay",
        ageGroup: "teen",
        tags: ["聪明", "学霸", "少年", "冷静"],
        description: "天才同桌音，适合学霸角色",
    },
    {
        id: "vc_wumeiyujie",
        name: "妩媚御姐",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_female_wumeiyujie_tob",
        category: "roleplay",
        ageGroup: "adult",
        tags: ["妩媚", "御姐", "性感", "成熟"],
        description: "妩媚御姐音，适合性感成熟女性",
    },
    {
        id: "vc_guaogongzi",
        name: "孤傲公子",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "ICL_zh_male_guaogongzi_v1_tob",
        category: "roleplay",
        ageGroup: "adult",
        tags: ["孤傲", "公子", "高冷", "贵族"],
        description: "孤傲公子音，适合古风贵族角色",
    },
    {
        id: "vc_popo",
        name: "婆婆",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_popo_mars_bigtts",
        category: "roleplay",
        ageGroup: "elder",
        tags: ["老年", "慈祥", "温暖", "奶奶"],
        description: "老年女声，适合慈祥长辈",
    },
    {
        id: "vc_naiqimengwa",
        name: "奶气萌娃",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_naiqimengwa_mars_bigtts",
        category: "roleplay",
        ageGroup: "child",
        tags: ["奶气", "萌", "可爱", "童声"],
        description: "萌娃童声，适合幼儿角色",
    },

    // ===== 旁白解说 (5 voices) =====
    {
        id: "vc_changtianyi",
        name: "悬疑解说",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_changtianyi_mars_bigtts",
        category: "narrator",
        ageGroup: "adult",
        tags: ["悬疑", "解说", "磁性", "深沉"],
        description: "悬疑解说音，适合悬疑惊悚内容",
    },
    {
        id: "vc_chunhui",
        name: "广告解说",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_chunhui_mars_bigtts",
        category: "narrator",
        ageGroup: "adult",
        tags: ["广告", "解说", "清晰", "专业"],
        description: "广告解说音，适合商业内容",
    },
    {
        id: "vc_shaoergushi",
        name: "少儿故事",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_shaoergushi_mars_bigtts",
        category: "narrator",
        ageGroup: "adult",
        tags: ["故事", "温柔", "亲切", "儿童"],
        description: "少儿故事音，适合儿童内容旁白",
    },
    {
        id: "vc_ruyaqingnian",
        name: "儒雅青年",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_ruyaqingnian_mars_bigtts",
        category: "narrator",
        ageGroup: "adult",
        tags: ["儒雅", "解说", "稳重", "知性"],
        description: "儒雅旁白音，适合有声阅读",
    },
    {
        id: "vc_wenroushunv",
        name: "温柔淑女",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_wenroushunv_mars_bigtts",
        category: "narrator",
        ageGroup: "adult",
        tags: ["温柔", "淑女", "优雅", "舒适"],
        description: "温柔旁白音，适合有声阅读",
    },

    // ===== 童声 (4 voices) =====
    {
        id: "vc_tiancaitongsheng",
        name: "天才童声",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_tiancaitongsheng_mars_bigtts",
        category: "child",
        ageGroup: "child",
        tags: ["童声", "聪明", "活泼", "可爱"],
        description: "聪明男童音",
    },
    {
        id: "vc_peiqi",
        name: "佩奇猪",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_peiqi_mars_bigtts",
        category: "child",
        ageGroup: "child",
        tags: ["童声", "可爱", "萌", "动画"],
        description: "可爱女童音，动画风格",
    },
    {
        id: "vc_xionger",
        name: "熊二",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_xionger_mars_bigtts",
        category: "child",
        ageGroup: "child",
        tags: ["童声", "憨厚", "可爱", "动画"],
        description: "憨厚男童音，动画风格",
    },
    {
        id: "vc_yingtaowanzi",
        name: "樱桃丸子",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_yingtaowanzi_mars_bigtts",
        category: "child",
        ageGroup: "child",
        tags: ["童声", "可爱", "活泼", "动画"],
        description: "活泼女童音，动画风格",
    },

    // ===== 方言口音 (6 voices) =====
    {
        id: "vc_beijingxiaoye",
        name: "北京小爷",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_beijingxiaoye_moon_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "北京口音",
        tags: ["北京", "爷们", "豪爽", "接地气"],
        description: "北京口音男声",
    },
    {
        id: "vc_jingqiangkanye",
        name: "京腔侃爷",
        gender: "male",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_male_jingqiangkanye_moon_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "北京口音",
        tags: ["北京", "侃爷", "幽默", "京味"],
        description: "京腔侃爷音",
    },
    {
        id: "vc_daimengchuanmei",
        name: "呆萌川妹",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_daimengchuanmei_moon_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "四川口音",
        tags: ["四川", "呆萌", "可爱", "接地气"],
        description: "四川口音女声",
    },
    {
        id: "vc_yueyunv",
        name: "粤语小溏",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_yueyunv_mars_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "粤语",
        tags: ["粤语", "广东", "甜美", "港风"],
        description: "粤语女声",
    },
    {
        id: "vc_wanwanxiaohe",
        name: "湾湾小何",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_wanwanxiaohe_moon_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "台湾口音",
        tags: ["台湾", "软糯", "可爱", "嗲"],
        description: "台湾口音女声",
    },
    {
        id: "vc_meituojieer",
        name: "妹坨洁儿",
        gender: "female",
        language: "zh-CN",
        engine: "volcengine",
        voiceType: "zh_female_meituojieer_moon_bigtts",
        category: "dialect",
        ageGroup: "adult",
        dialect: "长沙口音",
        tags: ["长沙", "湖南", "活泼", "接地气"],
        description: "长沙口音女声",
    },

    // ===== 英文音色 (5 voices) =====
    {
        id: "vc_adam",
        name: "Adam (美式男声)",
        gender: "male",
        language: "en-US",
        engine: "volcengine",
        voiceType: "en_male_adam_mars_bigtts",
        category: "english",
        ageGroup: "adult",
        tags: ["美式", "自然", "商务", "清晰"],
        description: "美式英语男声",
    },
    {
        id: "vc_amanda",
        name: "Amanda (美式女声)",
        gender: "female",
        language: "en-US",
        engine: "volcengine",
        voiceType: "en_female_amanda_mars_bigtts",
        category: "english",
        ageGroup: "adult",
        tags: ["美式", "自然", "温暖", "亲切"],
        description: "美式英语女声",
    },
    {
        id: "vc_emily",
        name: "Emily (英式女声)",
        gender: "female",
        language: "en-GB",
        engine: "volcengine",
        voiceType: "en_female_emily_mars_bigtts",
        category: "english",
        ageGroup: "adult",
        tags: ["英式", "优雅", "知性", "专业"],
        description: "英式英语女声",
    },
    {
        id: "vc_smith",
        name: "Smith (英式男声)",
        gender: "male",
        language: "en-GB",
        engine: "volcengine",
        voiceType: "en_male_smith_mars_bigtts",
        category: "english",
        ageGroup: "adult",
        tags: ["英式", "绅士", "稳重", "专业"],
        description: "英式英语男声",
    },
    {
        id: "vc_sarah",
        name: "Sarah (澳洲女声)",
        gender: "female",
        language: "en-AU",
        engine: "volcengine",
        voiceType: "en_female_sarah_mars_bigtts",
        category: "english",
        ageGroup: "adult",
        tags: ["澳洲", "自然", "活力", "亲切"],
        description: "澳洲英语女声",
    },
];

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Default voice for Volcengine TTS
 */
export const DEFAULT_VOLCENGINE_VOICE = "vc_cancan";

/**
 * Default narrator voice for Volcengine TTS
 */
export const DEFAULT_VOLCENGINE_NARRATOR_VOICE = "vc_changtianyi";

/**
 * Get voice by ID
 */
export function getVolcengineVoice(voiceId: string): TTSVoice | undefined {
    return VOLCENGINE_VOICES.find(v => v.id === voiceId);
}

/**
 * Get voices by category
 */
export function getVoicesByCategory(category: VoiceCategory): TTSVoice[] {
    return VOLCENGINE_VOICES.filter(v => v.category === category);
}

/**
 * Get voices by gender
 */
export function getVolcengineVoicesByGender(gender: "male" | "female"): TTSVoice[] {
    return VOLCENGINE_VOICES.filter(v => v.gender === gender);
}

/**
 * Smart voice recommendation based on character attributes
 * @param gender - Character gender
 * @param ageRange - Character age range
 * @param personality - Character personality description (for keyword matching)
 * @returns Recommended voices sorted by relevance
 */
export function recommendVoices(
    gender?: string,
    ageRange?: string,
    personality?: string
): TTSVoice[] {
    let candidates = [...VOLCENGINE_VOICES];

    // 1. Filter by gender if specified
    if (gender === "male" || gender === "female") {
        candidates = candidates.filter(v => v.gender === gender);
    }

    // 2. Map ageRange to ageGroup and prioritize
    let targetAgeGroups: string[] = [];
    switch (ageRange) {
        case "child":
            targetAgeGroups = ["child", "teen"];
            break;
        case "teen":
            targetAgeGroups = ["teen", "adult"];
            break;
        case "adult":
            targetAgeGroups = ["adult", "teen"];
            break;
        case "elder":
            targetAgeGroups = ["elder", "adult"];
            break;
        default:
            targetAgeGroups = ["adult", "teen", "child", "elder"];
    }

    // 3. Extract keywords from personality for tag matching
    const keywords: string[] = [];
    if (personality) {
        const keywordMap: Record<string, string[]> = {
            "活泼": ["活泼", "活力", "开朗", "青春"],
            "温柔": ["温柔", "温暖", "柔美", "体贴"],
            "冷酷": ["冷酷", "高冷", "冷淡", "冷峻"],
            "霸道": ["霸道", "强势", "傲娇"],
            "可爱": ["可爱", "萌", "甜美", "乖巧"],
            "成熟": ["成熟", "稳重", "知性", "优雅"],
            "阳光": ["阳光", "开朗", "青春", "活力"],
            "御姐": ["御姐", "成熟", "高冷", "强势"],
            "少年": ["少年", "青春", "热血", "阳光"],
            "甜美": ["甜美", "可爱", "甜蜜", "萌"],
        };

        for (const [key, values] of Object.entries(keywordMap)) {
            if (personality.includes(key)) {
                keywords.push(...values);
            }
        }
    }

    // 4. Score and sort candidates
    const scored = candidates.map(voice => {
        let score = 0;

        // Age group match
        const ageIndex = targetAgeGroups.indexOf(voice.ageGroup || "adult");
        if (ageIndex !== -1) {
            score += (4 - ageIndex) * 10; // Higher score for better match
        }

        // Tag keyword match
        if (voice.tags && keywords.length > 0) {
            const matchCount = voice.tags.filter(tag =>
                keywords.some(kw => tag.includes(kw) || kw.includes(tag))
            ).length;
            score += matchCount * 5;
        }

        // Prefer general category for unspecified characters
        if (voice.category === "general") {
            score += 3;
        }

        return { voice, score };
    });

    scored.sort((a, b) => b.score - a.score);

    return scored.map(s => s.voice);
}

/**
 * Map from voiceType to voice ID for lookup
 */
export const VOLCENGINE_VOICE_TYPE_MAP: Record<string, string> = VOLCENGINE_VOICES.reduce(
    (acc, voice) => {
        if (voice.voiceType) {
            acc[voice.voiceType] = voice.id;
        }
        return acc;
    },
    {} as Record<string, string>
);
