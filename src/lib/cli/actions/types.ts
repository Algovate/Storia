/**
 * Shared types for CLI actions
 */

export interface StepOutput {
    step: number;
    name: string;
    startTime: string;
    success?: boolean;
    skipped?: boolean;
    elapsedTimeMs?: number;
    output?: unknown;
    error?: string;
    input?: unknown;
}
