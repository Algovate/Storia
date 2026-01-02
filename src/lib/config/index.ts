/**
 * Unified Configuration Module
 * 
 * Re-exports all configuration modules for convenient import:
 * import { RHYTHM_TAGS, CAMERA_ANGLES, SHOT_TYPES } from "@/lib/config";
 * 
 * For server-side YAML configuration, use:
 * import { getAppConfig, getAIConfig, getServicesConfig } from "@/lib/config/server";
 */

// =============================================================================
// Runtime Configuration (TypeScript modules - client-safe)
// =============================================================================

// Rhythm configuration (PRD 6.2 - 节奏标签)
export {
    RHYTHM_TAGS,
    type RhythmTag,
    getRecommendedDuration,
    isValidRhythmTag,
    inferRhythmFromDuration,
    getRhythmConfig,
    suggestRhythmFromEmotion,
    getRhythmDisplayInfo,
} from "../rhythmConfig";

// Camera configuration (PRD 6.2 - 构图信息)
export {
    SHOT_TYPES,
    CAMERA_ANGLES,
    type ShotType,
    type CameraAngle,
    type CameraConfig,
    mapLegacyCameraType,
    getShotTypeConfig,
    getCameraAngleConfig,
    isValidShotType,
    isValidCameraAngle,
    buildCameraPromptDescription,
    suggestCameraAngle,
    getCameraDisplayInfo,
} from "../cameraConfig";

// Timeline configuration (PRD 6.2 - 时间轴控制)
export {
    type TimelineConfig,
    DEFAULT_SUBTITLE_IN_DELAY,
    DEFAULT_SUBTITLE_OUT_BUFFER,
    MIN_SUBTITLE_DURATION,
    calculatePanelTimeline,
    calculateProjectTimeline,
    getTotalDuration,
    validateSubtitleTiming,
    formatTime,
    parseTime,
} from "../timelineConfig";

// Consistency profiles
export {
    type ConsistencyProfile,
    NORMAL_PROFILE,
    ACTION_COMIC_PROFILE,
    PROFILES,
    getConsistencyProfile,
} from "../consistencyProfiles";

// Comic mode configuration
export {
    COMIC_MODES,
    type ComicMode,
    detectComicMode,
    type ComicModeDetectionResult,
} from "../comicModeDetector";
