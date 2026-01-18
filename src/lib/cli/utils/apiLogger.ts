/**
 * API Logger for CLI commands
 * Logs AI API request/response to files for debugging and analysis
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';

export interface ApiLogEntry {
    timestamp: string;
    type: 'image' | 'video';
    episodeId: string;
    panelId?: string;
    step: string;
    model: string;
    provider?: string;
    request: Record<string, unknown>;
    response: {
        success: boolean;
        imageDataLength?: number;
        imageDataHash?: string;
        videoUrl?: string;
        taskId?: string;
        mimeType?: string;
        error?: string;
        [key: string]: unknown;
    };
}

/**
 * Calculate hash of base64 image data
 */
function calculateImageHash(imageData: string): string {
    try {
        return createHash('sha256').update(imageData).digest('hex').substring(0, 16);
    } catch {
        return 'unknown';
    }
}

/**
 * Sanitize request/response data for logging
 * - Replace base64 image data with summary
 * - Truncate very long strings
 */
function sanitizeData(data: unknown, maxLength: number = 10000): unknown {
    if (typeof data === 'string') {
        // Check if it's base64 image data (long base64 string)
        if (data.length > 1000 && /^[A-Za-z0-9+/=\s\n\r]*$/.test(data)) {
            return {
                _type: 'base64_image_data',
                length: data.length,
                hash: calculateImageHash(data),
                preview: data.substring(0, 100) + '...'
            };
        }
        
        // Truncate very long strings
        if (data.length > maxLength) {
            return data.substring(0, maxLength) + `...[truncated, total: ${data.length}]`;
        }
        
        return data;
    }
    
    if (Array.isArray(data)) {
        return data.map(item => sanitizeData(item, maxLength));
    }
    
    if (data && typeof data === 'object') {
        const sanitized: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
            sanitized[key] = sanitizeData(value, maxLength);
        }
        return sanitized;
    }
    
    return data;
}

/**
 * Log API call to file
 */
export async function logApiCall(entry: ApiLogEntry): Promise<string | null> {
    try {
        // Ensure output directory exists
        const logDir = path.join(process.cwd(), 'output', 'api-logs');
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
        
        // Generate filename
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').substring(0, 19);
        const panelPart = entry.panelId ? `_${entry.panelId.substring(0, 8)}` : '';
        const filename = `${entry.type}_${entry.episodeId.substring(0, 8)}${panelPart}_${timestamp}.json`;
        const filePath = path.join(logDir, filename);
        
        // Sanitize data before writing
        const sanitizedEntry: ApiLogEntry = {
            ...entry,
            request: sanitizeData(entry.request) as Record<string, unknown>,
            response: sanitizeData(entry.response) as ApiLogEntry['response']
        };
        
        // Write to file
        fs.writeFileSync(filePath, JSON.stringify(sanitizedEntry, null, 2), 'utf-8');
        
        return filePath;
    } catch (error) {
        console.error('[ApiLogger] Failed to log API call:', error);
        return null;
    }
}

/**
 * Log image generation API call
 */
export async function logImageApiCall(
    episodeId: string,
    panelId: string | undefined,
    model: string,
    provider: string | undefined,
    request: {
        prompt: string;
        model?: string;
        aspectRatio?: string;
        resolution?: string;
        referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
        [key: string]: unknown;
    },
    response: {
        imageData?: string;
        mimeType?: string;
        error?: string;
        [key: string]: unknown;
    }
): Promise<string | null> {
    const entry: ApiLogEntry = {
        timestamp: new Date().toISOString(),
        type: 'image',
        episodeId,
        panelId,
        step: 'image',
        model,
        provider,
        request: {
            prompt: request.prompt,
            model: request.model || model,
            aspectRatio: request.aspectRatio,
            resolution: request.resolution,
            referenceImageCount: request.referenceImages?.length || 0,
            // Include other request parameters
            ...Object.fromEntries(
                Object.entries(request).filter(([key]) => 
                    !['prompt', 'model', 'aspectRatio', 'resolution', 'referenceImages'].includes(key)
                )
            )
        },
        response: {
            success: !!response.imageData && !response.error,
            imageDataLength: response.imageData?.length,
            imageDataHash: response.imageData ? calculateImageHash(response.imageData) : undefined,
            mimeType: response.mimeType,
            error: response.error
        }
    };
    
    return logApiCall(entry);
}

/**
 * Log video generation API call
 */
export async function logVideoApiCall(
    episodeId: string,
    panelId: string | undefined,
    model: string,
    provider: string | undefined,
    request: {
        prompt?: string;
        model?: string;
        duration?: number;
        size?: string;
        startImage?: string;
        [key: string]: unknown;
    },
    response: {
        success: boolean;
        taskId?: string;
        assetUrl?: string;
        videoUrl?: string;
        error?: string;
        [key: string]: unknown;
    }
): Promise<string | null> {
    const entry: ApiLogEntry = {
        timestamp: new Date().toISOString(),
        type: 'video',
        episodeId,
        panelId,
        step: 'video',
        model,
        provider,
        request: sanitizeData(request) as Record<string, unknown>,
        response: {
            success: response.success,
            taskId: response.taskId,
            videoUrl: response.assetUrl || response.videoUrl,
            error: response.error,
            // Include other response fields
            ...Object.fromEntries(
                Object.entries(response).filter(([key]) => 
                    !['success', 'taskId', 'assetUrl', 'videoUrl', 'error'].includes(key)
                )
            )
        }
    };
    
    return logApiCall(entry);
}
