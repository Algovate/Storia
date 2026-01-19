/**
 * Error Message Utilities
 * Shared utilities for converting technical errors to user-friendly messages
 */

/**
 * Convert technical API errors to user-friendly Chinese messages
 * 
 * @param error - The error object or message
 * @param defaultMessage - Default message if no pattern matches
 * @returns User-friendly error message in Chinese
 */
export function getUserFriendlyErrorMessage(
    error: unknown,
    defaultMessage: string = "操作失败，请重试"
): string {
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Gemini/Google API specific errors
    if (errorMessage.includes("location is not supported") || errorMessage.includes("FAILED_PRECONDITION")) {
        return "AI 服务在当前地区不可用，请检查网络代理设置或联系管理员";
    }
    if (errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        return "API 配额已用尽，请稍后重试或联系管理员";
    }
    if (errorMessage.includes("RATE_LIMIT") || errorMessage.includes("rate limit")) {
        return "请求过于频繁，请稍后重试";
    }
    if (errorMessage.includes("INVALID_API_KEY") || errorMessage.includes("API key")) {
        return "API 密钥无效，请检查配置";
    }
    if (errorMessage.includes("PERMISSION_DENIED")) {
        return "API 权限不足，请检查账户设置";
    }
    if (errorMessage.includes("UNAVAILABLE") || errorMessage.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }
    if (errorMessage.includes("timeout") || errorMessage.includes("DEADLINE_EXCEEDED")) {
        return "请求超时，请稍后重试";
    }
    if (errorMessage.includes("network") || errorMessage.includes("Failed to fetch")) {
        return "网络连接失败，请检查网络设置";
    }

    // Return cleaned message or default
    const cleaned = errorMessage.replace(/^Error:\s*/i, "").slice(0, 200);
    return cleaned || defaultMessage;
}
