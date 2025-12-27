/**
 * Camera configuration for comic panels
 * Based on PRD-0.5 Section 6.2 - 构图信息（景别 / 机位）
 * 
 * Extends the basic cameraType with:
 * - Camera angles (俯视/仰视等)
 * - Shot types (更细粒度的景别)
 */

// ============================================================================
// Shot Types (景别) - Extended from basic close-up/medium/wide
// ============================================================================

export const SHOT_TYPES = [
    { value: "extreme-close-up", label: "大特写", abbr: "ECU", description: "面部特写，突出表情细节" },
    { value: "close-up", label: "特写", abbr: "CU", description: "头部至肩部" },
    { value: "medium-close", label: "中特写", abbr: "MCU", description: "胸部以上" },
    { value: "medium", label: "中景", abbr: "MS", description: "腰部以上，适合对话" },
    { value: "medium-wide", label: "中全景", abbr: "MWS", description: "膝盖以上" },
    { value: "wide", label: "全景", abbr: "WS", description: "全身，展示人物与环境" },
    { value: "extreme-wide", label: "大全景", abbr: "EWS", description: "环境为主，人物较小" },
] as const;

export type ShotType = typeof SHOT_TYPES[number]["value"];

// ============================================================================
// Camera Angles (机位角度)
// ============================================================================

export const CAMERA_ANGLES = [
    { value: "eye-level", label: "平视", icon: "👁️", description: "与角色视线平行，标准视角" },
    { value: "high-angle", label: "俯视", icon: "⬇️", description: "从上方看下，角色显得弱小" },
    { value: "low-angle", label: "仰视", icon: "⬆️", description: "从下方看上，角色显得强大" },
    { value: "bird-eye", label: "鸟瞰", icon: "🦅", description: "正上方俯视，全局视角" },
    { value: "worm-eye", label: "虫视", icon: "🐛", description: "极低角度仰视，戏剧效果" },
    { value: "dutch", label: "倾斜", icon: "📐", description: "倾斜角度，不安/紧张感" },
] as const;

export type CameraAngle = typeof CAMERA_ANGLES[number]["value"];

// ============================================================================
// Camera Config Interface
// ============================================================================

export interface CameraConfig {
    type: ShotType;
    angle?: CameraAngle;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Map legacy cameraType to new shot type
 * Ensures backward compatibility
 */
export function mapLegacyCameraType(cameraType: string | null | undefined): ShotType {
    if (!cameraType) return "medium";

    // Direct mapping for existing values
    const mapping: Record<string, ShotType> = {
        "close-up": "close-up",
        "medium": "medium",
        "wide": "wide",
    };

    return mapping[cameraType] || "medium";
}

/**
 * Get shot type configuration
 */
export function getShotTypeConfig(shotType: ShotType | string | null | undefined) {
    return SHOT_TYPES.find(s => s.value === shotType);
}

/**
 * Get camera angle configuration
 */
export function getCameraAngleConfig(angle: CameraAngle | string | null | undefined) {
    return CAMERA_ANGLES.find(a => a.value === angle);
}

/**
 * Check if a value is a valid shot type
 */
export function isValidShotType(value: unknown): value is ShotType {
    return typeof value === "string" && SHOT_TYPES.some(s => s.value === value);
}

/**
 * Check if a value is a valid camera angle
 */
export function isValidCameraAngle(value: unknown): value is CameraAngle {
    return typeof value === "string" && CAMERA_ANGLES.some(a => a.value === value);
}

/**
 * Build camera description for image generation prompt
 */
export function buildCameraPromptDescription(
    shotType: ShotType | string | null | undefined,
    angle: CameraAngle | string | null | undefined
): string {
    const parts: string[] = [];

    // Shot type
    const shotConfig = getShotTypeConfig(shotType);
    if (shotConfig) {
        parts.push(`${shotConfig.label} (${shotConfig.abbr})`);
    }

    // Angle
    const angleConfig = getCameraAngleConfig(angle);
    if (angleConfig && angleConfig.value !== "eye-level") {
        parts.push(`${angleConfig.label}角度`);
    }

    if (parts.length === 0) return "";

    return `Camera: ${parts.join(", ")}`;
}

/**
 * Parse camera config JSON safely
 */
export function parseCameraConfig(configJson: string | null | undefined): CameraConfig | null {
    if (!configJson) return null;

    try {
        const parsed = JSON.parse(configJson);
        if (typeof parsed === "object" && parsed !== null && isValidShotType(parsed.type)) {
            return {
                type: parsed.type,
                angle: isValidCameraAngle(parsed.angle) ? parsed.angle : undefined,
            };
        }
    } catch {
        // Invalid JSON
    }

    return null;
}

/**
 * Serialize camera config to JSON
 */
export function serializeCameraConfig(config: CameraConfig | null | undefined): string | null {
    if (!config) return null;
    return JSON.stringify(config);
}

/**
 * Suggest camera angle based on emotion and action
 * Returns a recommended angle for dramatic effect
 */
export function suggestCameraAngle(
    emotion: string | null | undefined,
    action: string | null | undefined
): CameraAngle {
    const emotionLower = emotion?.toLowerCase() || "";
    const actionLower = action?.toLowerCase() || "";

    // Power/dominance scenes
    if (emotionLower.includes("powerful") || emotionLower.includes("confident") ||
        emotionLower.includes("威严") || emotionLower.includes("自信") ||
        actionLower.includes("宣布") || actionLower.includes("命令")) {
        return "low-angle";
    }

    // Vulnerability/weakness
    if (emotionLower.includes("scared") || emotionLower.includes("weak") ||
        emotionLower.includes("害怕") || emotionLower.includes("脆弱") ||
        actionLower.includes("跪") || actionLower.includes("倒下")) {
        return "high-angle";
    }

    // Tension/unease
    if (emotionLower.includes("confused") || emotionLower.includes("dizzy") ||
        emotionLower.includes("混乱") || emotionLower.includes("眩晕") ||
        actionLower.includes("追逐") || actionLower.includes("逃跑")) {
        return "dutch";
    }

    // Overview/establishment
    if (actionLower.includes("俯瞰") || actionLower.includes("全景") ||
        actionLower.includes("城市") || actionLower.includes("战场")) {
        return "bird-eye";
    }

    return "eye-level";
}

/**
 * Get display info for UI
 */
export function getCameraDisplayInfo(
    shotType: ShotType | string | null | undefined,
    angle: CameraAngle | string | null | undefined
): { shotLabel: string; angleLabel: string; angleIcon: string } {
    const shotConfig = getShotTypeConfig(shotType);
    const angleConfig = getCameraAngleConfig(angle);

    return {
        shotLabel: shotConfig?.label || "中景",
        angleLabel: angleConfig?.label || "平视",
        angleIcon: angleConfig?.icon || "👁️",
    };
}
