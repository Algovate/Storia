/**
 * AI Orchestration Utility Functions
 * 
 * Pure utility functions for AI orchestration feature.
 * These functions handle validation, error messages, and formatting.
 */

/**
 * Validates if a panel has content suitable for AI orchestration
 */
import type { VoiceConfig } from "@/types/episode";

/**
 * Validates if a panel has content suitable for AI orchestration
 */
export function validatePanelContent(
    narration: string | null,
    dialogue: string | null
): { valid: boolean; error?: string } {
    if (!narration && !dialogue) {
        return {
            valid: false,
            error: "该分镜没有旁白或对话内容，无法进行 AI 编排"
        };
    }

    return { valid: true };
}

/**
 * Converts error objects to user-friendly Chinese messages
 */
export function getAIOrchestrationErrorMessage(error: unknown): string {
    if (!error) return "未知错误";

    const message = error instanceof Error ? error.message : String(error);

    // API-specific errors
    if (message.includes("RATE_LIMIT") || message.includes("quota")) {
        return "AI 服务调用过于频繁，请稍后重试";
    }

    if (message.includes("timeout") || message.includes("DEADLINE")) {
        return "AI 响应超时，请重试";
    }

    if (message.includes("UNAVAILABLE") || message.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }

    if (message.includes("network") || message.includes("Failed to fetch")) {
        return "网络连接失败，请检查网络设置";
    }

    // Return original message if no specific match
    return message;
}

/**
 * Formats success message with track count and duration
 */
export function formatOrchestrationSuccess(
    trackCount: number,
    totalDuration?: number
): string {
    let message = `AI 编排完成：${trackCount} 条语音轨道`;

    if (totalDuration !== undefined && totalDuration !== null) {
        message += `，总时长 ${totalDuration.toFixed(1)}s`;
    }

    return message;
}

/**
 * Type definitions for orchestration API responses
 */
export interface OrchestrationTrack {
    id: string;
    type: "narration" | "dialogue";
    speakerName: string;
    characterId?: string;
    text: string;
    voiceConfig: VoiceConfig;
    emotion?: string;
    startTime: number;
    duration: number;
    audioUrl?: string;
    status: "pending" | "generating" | "success" | "failed";
}

export interface OrchestrationResponse {
    success: boolean;
    tracks: OrchestrationTrack[];
    totalDuration: number;
    directorNotes?: string;
}

export interface OrchestrationError {
    error: string;
}
