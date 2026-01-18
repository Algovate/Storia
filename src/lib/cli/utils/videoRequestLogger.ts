/**
 * Video Request Logger
 * Unified logging utility for video generation requests in verbose mode
 * Provides structured output showing complete request details including FormData and JSON formats
 */

import { isVerbose } from './logger';
import type { ConfigSource } from './aiRequestLogger';

/**
 * FormData field information
 */
export interface FormDataField {
    name: string;
    value: string | number | boolean;
    type: 'text' | 'file';
    /** For file fields: filename, size, mimeType */
    fileInfo?: {
        filename?: string;
        size?: number;
        mimeType?: string;
    };
}

/**
 * Image information for video requests
 */
export interface ImageInfo {
    field: string; // "input_reference", "input_source"
    filename?: string;
    size?: number;
    mimeType?: string;
    source: string; // URL or "data:image/..." (truncated for display)
}

/**
 * Video request information for logging
 */
export interface VideoRequestInfo {
    /** Adapter name (e.g., "Sora2Adapter", "YunwuAdapter") */
    adapter: string;
    /** Model ID */
    model: string;
    /** Provider ID (e.g., "openai", "yunwu") */
    provider?: string;
    /** API endpoint URL */
    endpoint?: string;
    
    /** Full prompt text (not truncated in storage) */
    prompt: string;
    
    /** FormData fields (if using FormData) */
    formData?: {
        fields: FormDataField[];
    };
    
    /** JSON body (if using JSON request) */
    jsonBody?: Record<string, unknown>;
    
    /** Image information */
    images?: ImageInfo[];
    
    /** Request parameters */
    duration?: number;
    size?: string;
    aspectRatio?: string;
    otherParams?: Record<string, unknown>;
    
    /** Source information */
    configSource?: ConfigSource;
    /** Template file used to generate prompt */
    templateFile?: string;
}

/**
 * Format prompt with truncation for display (but store full length)
 */
function formatPromptForDisplay(prompt: string, maxLength: number = 800): { preview: string; full: string; truncated: boolean } {
    const full = prompt || '';
    const truncated = full.length > maxLength;
    const preview = truncated ? `${full.substring(0, maxLength)}...` : full;
    
    return { preview, full, truncated };
}

/**
 * Format file size in human-readable format
 */
function formatFileSize(bytes?: number): string {
    if (!bytes) return 'unknown size';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Extract image info from source (data URI or URL)
 */
function extractImageInfo(source: string, fieldName: string, filename?: string): ImageInfo {
    const info: ImageInfo = {
        field: fieldName,
        filename: filename,
        source: source.length > 100 ? `${source.substring(0, 100)}...` : source,
    };
    
    // Try to extract from data URI
    if (source.startsWith('data:')) {
        const match = source.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
            info.mimeType = match[1];
            const base64Data = match[2];
            // Estimate size (base64 is ~4/3 of original size)
            info.size = Math.round((base64Data.length * 3) / 4);
        }
    }
    
    return info;
}

/**
 * Format FormData fields for display
 */
function formatFormDataFields(fields: FormDataField[]): string[] {
    const lines: string[] = [];
    
    for (const field of fields) {
        if (field.type === 'file' && field.fileInfo) {
            const sizeStr = formatFileSize(field.fileInfo.size);
            const mimeTypeStr = field.fileInfo.mimeType ? `, ${field.fileInfo.mimeType}` : '';
            const filenameStr = field.fileInfo.filename ? `"${field.fileInfo.filename}"` : 'file';
            lines.push(`  ${field.name}: [file] ${filenameStr} (${sizeStr}${mimeTypeStr})`);
        } else {
            const valueStr = typeof field.value === 'string' && field.value.length > 200
                ? `"${field.value.substring(0, 200)}... (${field.value.length} chars)"`
                : `"${String(field.value)}"`;
            lines.push(`  ${field.name}: ${valueStr}`);
        }
    }
    
    return lines;
}

/**
 * Format JSON body for display
 */
function formatJsonBody(jsonBody: Record<string, unknown>): string {
    const entries = Object.entries(jsonBody);
    if (entries.length === 0) return '{}';
    
    const items = entries.map(([key, value]) => {
        if (typeof value === 'string' && value.length > 200) {
            return `  ${key}: "${value.substring(0, 200)}... (${value.length} chars)"`;
        }
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            return `  ${key}: Object(...)`;
        }
        if (Array.isArray(value)) {
            return `  ${key}: Array(${value.length})`;
        }
        if (typeof value === 'string') {
            return `  ${key}: "${value}"`;
        }
        return `  ${key}: ${String(value)}`;
    });
    
    return `{\n${items.join(',\n')}\n}`;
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
 * Log video request information in a structured format
 */
export function logVideoRequest(info: VideoRequestInfo): void {
    if (!isVerbose()) {
        return;
    }
    
    const {
        adapter,
        model,
        provider,
        endpoint,
        prompt,
        formData,
        jsonBody,
        images,
        duration,
        size,
        aspectRatio,
        otherParams,
        configSource,
        templateFile,
    } = info;
    
    // Format model display
    const modelDisplay = provider ? `${model} (${provider})` : model;
    
    // Format prompt
    const { preview: promptPreview, truncated: promptTruncated } = formatPromptForDisplay(prompt);
    
    // Build output lines
    const lines: string[] = [];
    lines.push(`\x1b[2m[Video Request]\x1b[0m ${adapter}.generate`);
    
    // Model information
    lines.push(`├─ Model: ${modelDisplay}`);
    
    // Endpoint (if available)
    let hasNonPromptItems = !!endpoint;
    if (endpoint) {
        lines.push(`├─ Endpoint: \x1b[2m${endpoint}\x1b[0m`);
    }
    
    // Configuration source
    const configSourceLines = formatConfigSource(configSource);
    hasNonPromptItems = hasNonPromptItems || configSourceLines.length > 0 || !!templateFile;
    if (templateFile) {
        lines.push(`├─ Template: \x1b[36m${templateFile}\x1b[0m`);
    }
    configSourceLines.forEach((line, index) => {
        const isLastInConfig = index === configSourceLines.length - 1;
        const hasMoreAfter = formData || jsonBody || duration || size || aspectRatio || otherParams || images;
        const prefix = isLastInConfig && !hasMoreAfter && !prompt ? '└─' : '├─';
        lines.push(`${prefix} ${line}`);
    });
    
    // Request format (FormData or JSON)
    const hasRequestFormat = !!formData || !!jsonBody;
    hasNonPromptItems = hasNonPromptItems || hasRequestFormat;
    if (formData) {
        lines.push(`├─ Request Format: FormData`);
        lines.push(`├─ FormData Fields:`);
        
        const fieldLines = formatFormDataFields(formData.fields);
        fieldLines.forEach((line, index) => {
            const isLast = index === fieldLines.length - 1;
            const hasMoreAfter = duration || size || aspectRatio || otherParams || images;
            const linePrefix = isLast && !hasMoreAfter && !prompt ? '│ └─' : '│ ├─';
            lines.push(`${linePrefix}${line}`);
        });
    } else if (jsonBody) {
        lines.push(`├─ Request Format: JSON`);
        const jsonStr = formatJsonBody(jsonBody);
        const jsonLines = jsonStr.split('\n').filter(l => l.trim());
        jsonLines.forEach((line, index) => {
            const isLast = index === jsonLines.length - 1;
            const hasMoreAfter = duration || size || aspectRatio || otherParams || images;
            const linePrefix = isLast && !hasMoreAfter && !prompt ? '│ └─' : '│ ├─';
            lines.push(`${linePrefix}${line.trim()}`);
        });
    }
    
    // Parameters
    const hasParams = !!duration || !!size || !!aspectRatio || (!!otherParams && Object.keys(otherParams).length > 0);
    hasNonPromptItems = hasNonPromptItems || hasParams;
    if (hasParams) {
        if (duration) lines.push(`├─ Duration: ${duration}s`);
        if (size) lines.push(`├─ Size: ${size}`);
        if (aspectRatio) lines.push(`├─ Aspect Ratio: ${aspectRatio}`);
        if (otherParams && Object.keys(otherParams).length > 0) {
            const otherKeys = Object.keys(otherParams);
            otherKeys.forEach((key, index) => {
                const isLast = index === otherKeys.length - 1;
                const hasMoreAfter = images && images.length > 0;
                const prefix = isLast && !hasMoreAfter && !prompt ? '└─' : '├─';
                lines.push(`${prefix} ${key}: ${JSON.stringify(otherParams[key])}`);
            });
        }
    }
    
    // Images
    if (images && images.length > 0) {
        hasNonPromptItems = true;
        lines.push(`├─ Images:`);
        images.forEach((img, index) => {
            const isLast = index === images.length - 1;
            const hasMoreAfter = !!prompt;
            const linePrefix = isLast && !hasMoreAfter ? '│ └─' : '│ ├─';
            const sizeStr = img.size ? ` (${formatFileSize(img.size)})` : '';
            const mimeStr = img.mimeType ? `, ${img.mimeType}` : '';
            const filenameStr = img.filename ? `"${img.filename}"` : img.field;
            lines.push(`${linePrefix} ${img.field}: ${filenameStr}${sizeStr}${mimeStr}`);
        });
    }
    
    // Prompt (full, not truncated) - always last
    const promptLength = prompt.length;
    const promptPrefix = hasNonPromptItems ? '└─' : '';
    lines.push(`${promptPrefix} Full Prompt (${promptLength} chars):`);
    
    // Format prompt with indentation
    const promptLines = promptPreview.split('\n');
    const lastLinePrefix = promptTruncated ? '    ...' : (promptLines.length > 1 ? '    ' : '');
    promptLines.forEach((line, index) => {
        if (index === promptLines.length - 1) {
            lines.push(`${lastLinePrefix}${line}`);
        } else {
            lines.push(`    ${line}`);
        }
    });
    
    // Output all lines
    console.log(lines.join('\n'));
}
