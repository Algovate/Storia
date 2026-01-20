/**
 * AI Request Logger
 * Unified logging utility for AI requests in verbose mode
 * Provides structured output showing request details, configuration sources, and call chains
 */

import { isVerbose } from './logger';

/**
 * Configuration source information
 */
export interface ConfigSource {
    /** Model configuration source (e.g., "config/models.yaml -> action_analysis") */
    modelConfig?: string;
    /** Episode configuration source (e.g., "episode.videoModel") */
    episodeConfig?: string;
    /** Series configuration source (e.g., "series.videoModel") */
    seriesConfig?: string;
    /** Panel configuration source (e.g., "panel.videoModel") */
    panelConfig?: string;
}

/**
 * AI request information for logging
 */
export interface AIRequestInfo {
    /** Actual prompt text sent to AI */
    prompt: string;
    /** Model ID (can be alias) */
    model: string;
    /** Provider ID (e.g., "google", "volcengine") */
    provider: string;
    /** Real model ID (resolved from alias) */
    realModelId?: string;
    /** Model display name (if available) */
    modelName?: string;
    /** API configuration parameters */
    config?: Record<string, unknown>;

    /** Caller identifier (e.g., "MotionPlanner.inferMotionFromAction") */
    caller?: string;
    /** Business description for user-facing feedback (e.g., "正在生成剧本") */
    businessDescription?: string;
    /** Configuration source information */
    configSource?: ConfigSource;

    /** Strategy used (e.g., "template-sora", "template-standard") */
    strategy?: string;
    /** Template file path (e.g., "config/templates/sora-narrative-cinema.yaml") */
    templateFile?: string;
}

/**
 * Extract prompt text from contents array
 */
function extractPromptFromContents(contents: unknown[]): string {
    if (!Array.isArray(contents) || contents.length === 0) {
        return '';
    }

    // Try to extract text from different content formats
    for (const content of contents) {
        if (typeof content === 'string') {
            return content;
        }

        if (content && typeof content === 'object' && 'parts' in content) {
            const parts = Array.isArray(content.parts) ? content.parts : [content.parts];
            for (const part of parts) {
                if (typeof part === 'string') {
                    return part;
                }
                if (part && typeof part === 'object' && 'text' in part) {
                    return String(part.text);
                }
            }
        }

        if (content && typeof content === 'object' && 'text' in content) {
            return String(content.text);
        }
    }

    return '[Unable to extract prompt]';
}

/**
 * Mapping from technical caller names to business descriptions
 */
const callerToBusinessDescription: Record<string, string> = {
    'generateScript': '正在生成剧本',
    '[generateScript]': '正在生成剧本',
    'analyzeCharacters': '正在分析角色',
    '[analyzeCharacters]': '正在分析角色',
    'analyzeItems': '正在分析道具',
    '[analyzeItems]': '正在分析道具',
    'splitScenes': '正在拆分场景',
    '[splitScenes]': '正在拆分场景',
    'generatePanels': '正在生成分镜',
    '[generatePanels]': '正在生成分镜',
    'expandAction': '正在扩展动作描述',
    '[expandAction]': '正在扩展动作描述',
    'validateBeatQuality': '正在验证 beat 质量',
    '[validateBeatQuality]': '正在验证 beat 质量',
};

/**
 * Get business description from caller name or mapping
 */
function getBusinessDescription(
    businessDescription?: string,
    caller?: string
): string {
    // Priority: businessDescription > mapping > caller
    if (businessDescription) {
        return businessDescription;
    }
    
    if (caller) {
        // Try exact match first
        if (callerToBusinessDescription[caller]) {
            return callerToBusinessDescription[caller];
        }
        
        // Try matching without brackets
        const callerWithoutBrackets = caller.replace(/^\[|\]$/g, '');
        if (callerToBusinessDescription[callerWithoutBrackets]) {
            return callerToBusinessDescription[callerWithoutBrackets];
        }
        
        // Try matching with brackets
        const callerWithBrackets = `[${callerWithoutBrackets}]`;
        if (callerToBusinessDescription[callerWithBrackets]) {
            return callerToBusinessDescription[callerWithBrackets];
        }
        
        // Try partial match (contains key)
        for (const [key, value] of Object.entries(callerToBusinessDescription)) {
            const keyWithoutBrackets = key.replace(/^\[|\]$/g, '');
            if (caller.includes(keyWithoutBrackets) || callerWithoutBrackets.includes(keyWithoutBrackets)) {
                return value;
            }
        }
    }
    
    return caller || 'Unknown';
}

/**
 * Log AI request information in a structured format
 * Separates business feedback from technical information
 */
export function logAIRequest(info: AIRequestInfo): void {
    if (!isVerbose()) {
        return;
    }

    const {
        prompt,
        model,
        modelName,
        caller,
        businessDescription
    } = info;

    // Format model display
    const modelDisplay = modelName
        ? `${model} (${modelName})`
        : model;

    // Get business description with fallback to mapping or caller
    const displayDescription = getBusinessDescription(businessDescription, caller);

    // Separate business feedback from technical information
    // If we have a business description (different from raw caller), show it separately
    const hasBusinessDescription = displayDescription !== caller && displayDescription !== 'Unknown';

    if (hasBusinessDescription) {
        // Show business feedback separately (in cyan color)
        console.log(`\x1b[36m${displayDescription}...\x1b[0m`);
    }

    // Always show technical AI Request information
    const promptLength = prompt?.length || 0;
    const technicalOutput = `\x1b[2m[AI Request]\x1b[0m ${modelDisplay} (${promptLength} chars)`;
    console.log(technicalOutput);
}

/**
 * Helper to extract caller from stack trace (fallback when not explicitly provided)
 */
export function getCallerFromStack(skipFrames: number = 3): string | undefined {
    try {
        const stack = new Error().stack;
        if (!stack) return undefined;

        const lines = stack.split('\n').slice(skipFrames);
        for (const line of lines) {
            // Match patterns like "at FunctionName (file:line:column)" or "at file:line:column"
            const match = line.match(/at\s+(?:(\w+(?:\.\w+)*)\s+)?\(?(.+?):(\d+):(\d+)\)?/);
            if (match) {
                const [, funcName, file, ,] = match;
                if (funcName && !funcName.startsWith('Object.') && !funcName.startsWith('Function.')) {
                    // Extract just the function/method name
                    const parts = funcName.split('.');
                    return parts.length > 1 ? parts.slice(-2).join('.') : funcName;
                }
                // Fallback to file name
                if (file) {
                    const fileName = file.split('/').pop()?.split('\\').pop();
                    if (fileName && fileName !== 'unifiedClient.ts') {
                        return fileName.replace(/\.ts$/, '').replace(/\.js$/, '');
                    }
                }
            }
        }
    } catch {
        // Ignore errors in stack trace parsing
    }

    return undefined;
}

/**
 * Helper to extract prompt from GenerateContentParams
 */
export function extractPromptFromParams(params: { contents: unknown[] }): string {
    return extractPromptFromContents(params.contents);
}
