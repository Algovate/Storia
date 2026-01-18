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
 * Format prompt with truncation for display
 */
function formatPrompt(prompt: string, maxLength: number = 500): { preview: string; full: string; truncated: boolean } {
    const full = prompt || '';
    const truncated = full.length > maxLength;
    const preview = truncated ? `${full.substring(0, maxLength)}...` : full;

    return { preview, full, truncated };
}

/**
 * Format configuration object for display
 */
function formatConfig(config: unknown): string {
    if (!config || typeof config !== 'object' || config === null) {
        return String(config || '{}');
    }

    const configObj = config as Record<string, unknown>;
    const keys = Object.keys(configObj).filter(key => {
        const value = configObj[key];
        // Filter out very large values (like image data)
        return value === null || value === undefined ||
            (typeof value !== 'object' && String(value).length < 200);
    });

    if (keys.length === 0) {
        return '{}';
    }

    const items = keys.map(key => {
        const value = configObj[key];
        if (value === null) return `${key}: null`;
        if (value === undefined) return `${key}: undefined`;
        if (typeof value === 'string') return `${key}: "${value}"`;
        if (typeof value === 'boolean' || typeof value === 'number') return `${key}: ${value}`;
        if (Array.isArray(value)) return `${key}: Array(${value.length})`;
        if (typeof value === 'object') return `${key}: Object(...)`;
        return `${key}: ${String(value)}`;
    });

    return `{ ${items.join(', ')} }`;
}

/**
 * Format configuration source for display
 */
function formatConfigSource(configSource?: ConfigSource): string[] {
    if (!configSource) {
        return [];
    }

    const lines: string[] = [];
    if (configSource.modelConfig) {
        lines.push(`Model: ${configSource.modelConfig}`);
    }
    if (configSource.episodeConfig) {
        lines.push(`Episode: ${configSource.episodeConfig}`);
    }
    if (configSource.seriesConfig) {
        lines.push(`Series: ${configSource.seriesConfig}`);
    }
    if (configSource.panelConfig) {
        lines.push(`Panel: ${configSource.panelConfig}`);
    }

    return lines;
}

/**
 * Log AI request information in a structured format
 */
export function logAIRequest(info: AIRequestInfo): void {
    if (!isVerbose()) {
        return;
    }

    const {
        prompt,
        model,
        provider,
        realModelId,
        modelName,
        config,
        caller,
        configSource,
        strategy,
        templateFile
    } = info;

    // Format model display
    const modelDisplay = modelName
        ? `${model} (${modelName})`
        : model;
    const providerInfo = realModelId && realModelId !== model
        ? `${provider}/${realModelId}`
        : provider;

    // Format prompt
    const { preview: promptPreview, truncated: promptTruncated } = formatPrompt(prompt);

    // Build output lines
    const lines: string[] = [];
    lines.push(`\x1b[2m[AI Request]\x1b[0m ${caller || 'Unknown'}`);

    // Model information
    lines.push(`├─ Model: ${modelDisplay} (\x1b[2m${providerInfo}\x1b[0m)`);

    // Configuration source
    const configSourceLines = formatConfigSource(configSource);
    if (configSourceLines.length > 0) {
        configSourceLines.forEach((line, index) => {
            const prefix = index === configSourceLines.length - 1 ? '└─' : '├─';
            lines.push(`${prefix} ${line}`);
        });
    }

    // Strategy and template (if applicable)
    if (strategy || templateFile) {
        const prefix = configSourceLines.length === 0 ? '├─' : '│ ';
        if (strategy) {
            lines.push(`${prefix} Strategy: \x1b[36m${strategy}\x1b[0m`);
        }
        if (templateFile) {
            lines.push(`${prefix} Template: \x1b[36m${templateFile}\x1b[0m`);
        }
    }

    // API Config
    if (config) {
        const configStr = formatConfig(config);
        const prefix = configSourceLines.length === 0 && !strategy && !templateFile ? '└─' : '│ ';
        lines.push(`${prefix} API Config: ${configStr}`);
    }

    // Prompt (with appropriate prefix)
    const promptPrefix = (configSourceLines.length === 0 && !strategy && !templateFile && !config)
        ? '└─'
        : '│ ';
    const promptLength = prompt.length;
    lines.push(`${promptPrefix} Prompt (${promptLength} chars):`);

    // Format prompt with indentation
    const promptLines = promptPreview.split('\n');
    const lastLinePrefix = promptTruncated ? '│   ...' : (promptLines.length > 1 ? '│   ' : '└─   ');
    promptLines.forEach((line, index) => {
        if (index === promptLines.length - 1) {
            lines.push(`${lastLinePrefix}${line}`);
        } else {
            lines.push(`│   ${line}`);
        }
    });

    // Output all lines
    console.log(lines.join('\n'));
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
