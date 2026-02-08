import type { Character, Panel } from "@/types/episode";
import type { Panel as PrismaPanel } from "@prisma/client";
import { CAMERA_TYPES, TRANSITION_LABELS, TRANSITION_TYPES, EMOTIONS } from "@/lib/config/constants";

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
// Formatting Utilities
// ============================================================================

/**
 * Format camera label (type or angle) to Chinese
 */
export function formatCameraLabel(value?: string | null): string | null {
    if (!value) return null;
    const match = CAMERA_TYPES.find(c => c.value === value.toLowerCase());
    return match ? match.label : value;
}

/**
 * Format transition label to Chinese
 */
export function formatTransitionLabel(value?: string | null): string | null {
    if (!value) return null;
    // Check direct mapping first (for legacy uppercase keys)
    const upperValue = value.toUpperCase();
    if (TRANSITION_LABELS[upperValue]) {
        return TRANSITION_LABELS[upperValue];
    }
    // Fallback to checking the array (for lowercase values)
    const match = TRANSITION_TYPES.find(t => t.value === value.toLowerCase());
    return match ? match.label : value;
}

/**
 * Format emotion label to Chinese
 */
export function formatEmotionLabel(value?: string | null): string | null {
    if (!value) return null;
    const match = EMOTIONS.find(e => e.value === value.toLowerCase());
    return match ? `${match.label} ${match.emoji}` : value;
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
        "emotion", "dialogue", "imageUrl", "imagePrompt", "status",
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
                (serialized as Record<string, unknown>)[field] = undefined;
            } else {
                (serialized as Record<string, unknown>)[field] = value;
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
            (serialized as Record<string, unknown>)[field] = serializeJsonField(value);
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
// Panel Attribute Copying
// ============================================================================

/**
 * Copy panel attributes for splitting or duplicating operations
 * Excludes fields that should not be copied:
 * - id (new panel will have new ID)
 * - order (will be set separately)
 * - action (will be set separately)
 * - startFrameDescription (should be null for new panels, user can edit later)
 * - shotTimeline* (should be null for new panels, user needs to regenerate)
 * - Generated content (imageUrl, videoUrl, etc.)
 * - Status (should be PENDING for new panels)
 * - Timeline control (timelineStart, subtitleInTime, subtitleOutTime)
 * 
 * @param sourcePanel Source panel to copy from
 * @param overrides Properties to override in the copied data
 * @returns Partial PrismaPanel data for creating a new panel
 */
export function copyPanelAttributes(
    sourcePanel: Panel | PrismaPanel,
    overrides?: Partial<Panel>
): Partial<PrismaPanel> {
    const copied: Partial<PrismaPanel> = {};

    // Copy basic attributes
    if (sourcePanel.sceneId !== undefined) copied.sceneId = sourcePanel.sceneId;
    if (sourcePanel.cameraType !== undefined) copied.cameraType = sourcePanel.cameraType;
    if (sourcePanel.cameraAngle !== undefined) copied.cameraAngle = sourcePanel.cameraAngle;
    if (sourcePanel.emotion !== undefined) copied.emotion = sourcePanel.emotion;
    if (sourcePanel.rhythmTag !== undefined) copied.rhythmTag = sourcePanel.rhythmTag;

    // Copy character and item references
    if (sourcePanel.charactersOnScreen !== undefined) copied.charactersOnScreen = sourcePanel.charactersOnScreen;
    if (sourcePanel.itemsOnScreen !== undefined) copied.itemsOnScreen = sourcePanel.itemsOnScreen;
    if (sourcePanel.characterConstraints !== undefined) copied.characterConstraints = sourcePanel.characterConstraints;
    if (sourcePanel.promptConstraints !== undefined) copied.promptConstraints = sourcePanel.promptConstraints;

    // Copy cinematic parameters
    if (sourcePanel.timeOfDay !== undefined) copied.timeOfDay = sourcePanel.timeOfDay;
    if (sourcePanel.focalLength !== undefined) copied.focalLength = sourcePanel.focalLength;
    if (sourcePanel.depthOfField !== undefined) copied.depthOfField = sourcePanel.depthOfField;
    if (sourcePanel.cameraMotion !== undefined) copied.cameraMotion = sourcePanel.cameraMotion;
    if (sourcePanel.transitionType !== undefined) copied.transitionType = sourcePanel.transitionType;

    // Copy video configuration
    if (sourcePanel.videoDuration !== undefined) copied.videoDuration = sourcePanel.videoDuration;
    if (sourcePanel.targetVideoDuration !== undefined) copied.targetVideoDuration = sourcePanel.targetVideoDuration;
    if (sourcePanel.durationLocked !== undefined) copied.durationLocked = sourcePanel.durationLocked ?? undefined;
    if (sourcePanel.videoModel !== undefined) copied.videoModel = sourcePanel.videoModel;
    if (sourcePanel.imageGenModel !== undefined) copied.imageGenModel = sourcePanel.imageGenModel;

    // Copy evidence and shot reason
    if (sourcePanel.evidenceRefs !== undefined) copied.evidenceRefs = sourcePanel.evidenceRefs;
    if (sourcePanel.evidenceNote !== undefined) copied.evidenceNote = sourcePanel.evidenceNote;
    if (sourcePanel.shotReason !== undefined) copied.shotReason = sourcePanel.shotReason;

    // Copy sound design (serialize if object)
    if (sourcePanel.soundDesignSpec !== undefined) {
        if (typeof sourcePanel.soundDesignSpec === "string") {
            copied.soundDesignSpec = sourcePanel.soundDesignSpec;
        } else if (sourcePanel.soundDesignSpec !== null) {
            copied.soundDesignSpec = JSON.stringify(sourcePanel.soundDesignSpec);
        } else {
            copied.soundDesignSpec = null;
        }
    }

    // Copy dialogue and narration
    if (sourcePanel.dialogue !== undefined) copied.dialogue = sourcePanel.dialogue;


    // Copy action semantic and FX config
    if (sourcePanel.actionSemantic !== undefined) copied.actionSemantic = sourcePanel.actionSemantic;
    if (sourcePanel.fxConfig !== undefined) copied.fxConfig = sourcePanel.fxConfig;
    if (sourcePanel.sfxConfig !== undefined) copied.sfxConfig = sourcePanel.sfxConfig;

    // Copy motion prompt and negative prompt
    if (sourcePanel.motionPrompt !== undefined) copied.motionPrompt = sourcePanel.motionPrompt;
    if (sourcePanel.negativePrompt !== undefined) copied.negativePrompt = sourcePanel.negativePrompt;

    // Explicitly exclude fields that should NOT be copied:
    // - startFrameDescription: null (user should edit or generate later)
    // - shotTimeline*: null (user needs to regenerate)
    // - imageUrl, imageData, videoUrl, aiVideoUrl: null (need to regenerate)
    // - status: PENDING (new panel)
    // - timelineStart, subtitleInTime, subtitleOutTime: null (reset)

    // Apply overrides
    if (overrides) {
        Object.assign(copied, serializePanelForSave(overrides as Panel));
    }

    return copied;
}
