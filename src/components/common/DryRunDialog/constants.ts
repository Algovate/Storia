/**
 * Constants for DryRunDialog component
 */

// Tab identifiers
export const TABS = {
    POSITIVE: 'positive',
    SYSTEM: 'system'
} as const;

// UI Labels
export const LABELS = {
    DIALOG_TITLE: '生成预演 (Dry Run)',
    DIALOG_SUBTITLE: '查看并调整用于生成的具体提示词和配置。',
    PROMPT_SECTION_TITLE: '提示词与参数 (可编辑)',
    ASSETS_SECTION_TITLE: '参考资产',
    POSITIVE_PROMPT: '正向提示词 (Positive)',
    SYSTEM_PROMPT: '系统提示词 (System)',
    POSITIVE_PROMPT_SHORT: '正向提示词',
    SYSTEM_PROMPT_SHORT: '系统提示词',
    LOADING_MESSAGE: '正在准备上下文...',
    ERROR_TITLE: '预览失败',
    NO_ASSETS: '暂无参考资产',
    TARGET_MODEL: '目标模型:',
    ASPECT_RATIO: '宽高比:',
    CANCEL: '取消',
    GENERATE: '使用此配置生成',
    COPIED: '已复制'
} as const;

// Placeholder text
export const PLACEHOLDERS = {
    POSITIVE_PROMPT: '正向提示词...'
} as const;

// Icons and visual elements
export const PROMPT_PREFIX = '>';

// Timing
export const DEFAULT_WAIT_TIME = 1000;
