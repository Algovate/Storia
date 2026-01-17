import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";

interface LogDirectorParams {
    episodeId: string;
    panelId?: string;
    type: string;
    action: string;
    input?: string | object;
    output?: string | object;
    metadata?: object;
}

/**
 * Log a decision or interaction from the AI Director.
 * This function is fire-and-forget to avoid blocking the main flow.
 */
export async function logDirectorAudit(params: LogDirectorParams) {
    try {
        await prisma.directorAuditLog.create({
            data: {
                episodeId: params.episodeId,
                panelId: params.panelId,
                type: params.type,
                action: params.action,
                input: serializeField(params.input),
                output: serializeField(params.output),
                metadata: serializeField(params.metadata),
            }
        });
    } catch (error) {
        // Fallback logger if DB write fails, but don't crash
        logger.error("[DirectorAudit] Failed to write audit log:", error as Error);
    }
}

/**
 * Safely serialize a field to JSON string if it's an object.
 * Returns null if the value is null or undefined.
 * Returns the string as-is if it's already a string.
 */
function serializeField(value: string | object | undefined | null): string | null {
    if (value === undefined || value === null) {
        return null;
    }

    if (typeof value === 'string') {
        return value;
    }

    return JSON.stringify(value);
}
