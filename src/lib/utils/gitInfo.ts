/**
 * Git Revision Information Utilities
 * 
 * Client-side utilities for reading git revision information
 * that was injected at build time via Next.js environment variables.
 */

export interface GitInfo {
    commitHash: string;
    branch: string;
    commitDate: string;
}

/**
 * Get git revision information from build-time environment variables.
 * 
 * @returns Git information object with commit hash, branch, and commit date
 */
export function getGitInfo(): GitInfo {
    return {
        commitHash: process.env.NEXT_PUBLIC_GIT_COMMIT_HASH || "unknown",
        branch: process.env.NEXT_PUBLIC_GIT_BRANCH || "unknown",
        commitDate: process.env.NEXT_PUBLIC_GIT_COMMIT_DATE || "unknown",
    };
}

/**
 * Format commit date for display.
 * 
 * @param commitDate - ISO date string from git
 * @returns Formatted date string
 */
export function formatCommitDate(commitDate: string): string {
    if (commitDate === "unknown") {
        return "unknown";
    }
    try {
        const date = new Date(commitDate);
        return date.toLocaleString("zh-CN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Shanghai",
        });
    } catch {
        return commitDate;
    }
}
