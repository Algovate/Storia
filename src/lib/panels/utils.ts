import type { Character, Panel } from "@/types/episode";
import prisma from "@/lib/infra/db";
import type { Panel as PrismaPanel } from "@prisma/client";

// ============================================================================
// Character Utilities
// ============================================================================

/**
 * Parse string array from raw value (JSON array or comma/newline-separated)
 * Supports both English and Chinese separators
 */
export function parseStringArray(raw?: string | null): string[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch {
        // Fallback to string parsing
    }
    // Support English and Chinese separators: comma, Chinese comma, Chinese pause mark
    return raw.split(/[\n,，、]/).map(item => item.trim()).filter(Boolean);
}

/**
 * Match character names to Character objects
 * Tries exact match first, then case-insensitive match
 */
export function matchCharacters(
    characterNames: string[],
    characters: Character[]
): Character[] {
    if (!characterNames.length || !characters.length) return [];
    
    return characterNames.map(name => {
        // First try exact match
        let match = characters.find(c => c.name === name);
        // If no exact match, try case-insensitive match as fallback
        if (!match) {
            match = characters.find(c => c.name.toLowerCase() === name.toLowerCase());
        }
        return match;
    }).filter((c): c is Character => !!c);
}

/**
 * Parse and match characters from panel's charactersOnScreen field
 */
export function parseAndMatchCharacters(
    charactersOnScreen: string | null | undefined,
    characters: Character[]
): Character[] {
    const names = parseStringArray(charactersOnScreen);
    return matchCharacters(names, characters);
}

// ============================================================================
// Panel Statistics
// ============================================================================

/**
 * Check if a panel has sound effects in its sound design spec
 */
function hasSoundEffects(soundDesignSpec: string | object | null | undefined): boolean {
    if (!soundDesignSpec) return false;

    if (typeof soundDesignSpec === "string") {
        const trimmed = soundDesignSpec.trim();
        if (!trimmed) return false;
        
        try {
            const spec = JSON.parse(trimmed) as { soundEffects?: unknown[] };
            return spec && typeof spec === "object" && Array.isArray(spec.soundEffects) && spec.soundEffects.length > 0;
        } catch {
            // If parsing fails but string is non-empty, assume it has content
            return true;
        }
    }

    // It's already an object
    if (typeof soundDesignSpec === "object") {
        const spec = soundDesignSpec as { soundEffects?: unknown[] };
        return Array.isArray(spec.soundEffects) && spec.soundEffects.length > 0;
    }

    return false;
}

/**
 * Calculate panel statistics
 */
export function calculatePanelStatistics(panels: Panel[]): {
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithVideo: number;
    panelsWithSfx: number;
} {
    let generatedCount = 0;
    let panelsWithAudio = 0;
    let panelsWithVideo = 0;
    let panelsWithSfx = 0;

    for (const panel of panels) {
        // Count panels with generated images
        if (panel.imageUrl && panel.status === "APPROVED") {
            generatedCount++;
        }

        // Count panels with audio
        if (panel.audioUrl) {
            panelsWithAudio++;
        }

        // Count panels with video
        if (panel.videoUrl || panel.aiVideoUrl) {
            panelsWithVideo++;
        }

        // Count panels with sound effects
        if (hasSoundEffects(panel.soundDesignSpec)) {
            panelsWithSfx++;
        }
    }

    return {
        generatedCount,
        panelsWithAudio,
        panelsWithVideo,
        panelsWithSfx,
    };
}

// ============================================================================
// Panel Serialization
// ============================================================================

/**
 * Serialize a value to JSON string if it's an object, otherwise return as-is
 */
function serializeJsonField(value: unknown): string | null | undefined {
    if (value === null || value === undefined) return value;
    if (typeof value === "string") return value;
    return JSON.stringify(value);
}

/**
 * Serialize panel for saving to database
 * Converts complex objects (arrays, objects) to JSON strings
 */
export function serializePanelForSave(panel: Panel): Partial<PrismaPanel> {
    const serialized: Partial<PrismaPanel> = {};

    // Simple string/number/boolean fields
    const simpleFields: Array<keyof Panel> = [
        "action", "evidenceRefs", "evidenceNote", "shotReason", "charactersOnScreen", "itemsOnScreen",
        "emotion", "dialogue", "narration", "imageUrl", "imagePrompt", "status",
        "errorMessage", "actionSemantic", "audioUrl", "audioPrompt", "videoUrl",
        "aiVideoUrl", "videoDuration", "targetVideoDuration", "cameraMotion",
        "transitionType", "cameraType", "cameraAngle", "rhythmTag", "motionPrompt",
        "negativePrompt", "videoModel", "shotTimeline", "shotTimelinePlanJson",
        "shotTimelineGridImageUrl", "timelineStart", "subtitleInTime", "subtitleOutTime",
        "timeOfDay", "focalLength", "depthOfField", "startFrameDescription", "order", "sceneId",
    ];

    for (const field of simpleFields) {
        const value = panel[field];
        if (value !== undefined) {
            // Handle null to undefined conversion for boolean fields
            if (field === "durationLocked" && value === null) {
                (serialized as any)[field] = undefined;
            } else {
                (serialized as any)[field] = value;
            }
        }
    }

    // Handle durationLocked separately due to null -> undefined conversion
    if (panel.durationLocked !== undefined) {
        serialized.durationLocked = panel.durationLocked ?? undefined;
    }

    // Serialize complex objects to JSON strings
    const jsonFields: Array<keyof Panel> = [
        "characterConstraints", "promptConstraints", "fxConfig", "sfxConfig", "shotSpecJson",
    ];

    for (const field of jsonFields) {
        const value = panel[field];
        if (value !== undefined) {
            (serialized as any)[field] = serializeJsonField(value);
        }
    }

    // Handle nullable JSON fields (keyframes, soundDesignSpec)
    if (panel.keyframes !== undefined) {
        serialized.keyframes = serializeJsonField(panel.keyframes);
    }

    if (panel.soundDesignSpec !== undefined) {
        serialized.soundDesignSpec = serializeJsonField(panel.soundDesignSpec);
    }

    return serialized;
}

// ============================================================================
// Panel Validation
// ============================================================================

/**
 * Validate if a panel can be manually approved
 * Returns error message string if validation fails, null if valid
 */
export function validatePanelForManualApproval(panel: PrismaPanel): string | null {
    if (!panel.imageUrl) {
        return "分镜必须包含图片才能手动批准";
    }

    if (panel.status === "APPROVED") {
        return "分镜已经处于批准状态";
    }

    if (panel.status === "GENERATING" || panel.status === "CHECKING") {
        return "分镜正在生成中，无法手动批准";
    }

    return null;
}

/**
 * Build manual approval message
 * Adds a note indicating this was manually approved
 */
export function buildManualApprovalMessage(existingErrorMessage: string | null): string | null {
    const MANUAL_NOTE = "[手动批准]";
    
    if (!existingErrorMessage) {
        return MANUAL_NOTE;
    }

    // If error message already contains manual note, return as is
    if (existingErrorMessage.includes(MANUAL_NOTE)) {
        return existingErrorMessage;
    }

    // Prepend manual note to existing error message
    return `${MANUAL_NOTE} ${existingErrorMessage}`;
}

// ============================================================================
// Episode Status Management
// ============================================================================

/**
 * Update episode status based on panel statuses
 */
export async function updateEpisodeStatusFromPanels(episodeId: string): Promise<void> {
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        select: { status: true },
    });

    if (panels.length === 0) {
        return; // No panels, keep current status
    }

    const allApproved = panels.every(p => p.status === "APPROVED");
    const hasGenerating = panels.some(p => 
        p.status === "GENERATING" || p.status === "CHECKING" || p.status === "PENDING"
    );
    const hasFailed = panels.some(p => p.status === "FAILED" || p.status === "REJECTED");

    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: { status: true },
    });

    if (!episode) return;

    let newStatus = episode.status;

    // Determine new status based on panel states
    if (allApproved) {
        newStatus = "DONE";
    } else if (hasGenerating) {
        newStatus = "GENERATING";
    } else if (hasFailed && episode.status !== "DONE") {
        // Only update if not already DONE (allows manual override)
        const initialStates = ["INIT", "STORY_READY", "REF_READY"];
        if (initialStates.includes(episode.status)) {
            newStatus = "GENERATING";
        }
    }

    // Only update if status changed
    if (newStatus !== episode.status) {
        await prisma.episode.update({
            where: { id: episodeId },
            data: { status: newStatus },
        });
    }
}

// ============================================================================
// Panel Order Management
// ============================================================================

/**
 * Resequence panel orders to be consecutive (0, 1, 2, ...)
 */
export async function resequencePanelOrders(episodeId: string): Promise<void> {
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        select: { id: true },
        orderBy: { order: "asc" },
    });

    if (panels.length === 0) return;

    await prisma.$transaction(
        panels.map((panel, index) =>
            prisma.panel.update({
                where: { id: panel.id },
                data: { order: index },
            })
        )
    );
}

/**
 * Resolve scene ID for a panel
 * Priority: provided sceneId > sourcePanel sceneId > first scene in episode
 */
export async function resolveSceneId(
    episodeId: string,
    providedSceneId?: string | null,
    sourcePanelSceneId?: string | null
): Promise<string | null> {
    // Try provided sceneId first
    if (providedSceneId) {
        const scene = await prisma.scene.findFirst({
            where: { id: providedSceneId, story: { episodeId } },
        });
        if (scene) return scene.id;
    }

    // Try source panel's sceneId
    if (sourcePanelSceneId) {
        const scene = await prisma.scene.findFirst({
            where: { id: sourcePanelSceneId, story: { episodeId } },
        });
        if (scene) return scene.id;
    }

    // Fallback: first scene in episode
    const firstScene = await prisma.scene.findFirst({
        where: { story: { episodeId } },
        orderBy: { order: "asc" },
    });

    return firstScene?.id ?? null;
}

/**
 * Shift panel orders to make room for a new panel at the specified order
 * All panels with order >= newOrder will have their order incremented by 1
 */
export async function shiftPanelOrders(episodeId: string, newOrder: number): Promise<void> {
    const panelsToShift = await prisma.panel.findMany({
        where: { episodeId, order: { gte: newOrder } },
        select: { id: true, order: true },
    });

    if (panelsToShift.length === 0) return;

    await prisma.$transaction(
        panelsToShift.map(panel =>
            prisma.panel.update({
                where: { id: panel.id },
                data: { order: panel.order + 1 },
            })
        )
    );
}
