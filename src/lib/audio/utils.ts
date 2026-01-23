/**
 * Audio-related utility functions
 */

type SmartAdjustScope = "all" | "video" | "audio";

/**
 * Get the appropriate smart adjust scope based on audio enabled status
 * 
 * @param audioEnabled - Whether audio features are enabled
 * @param preferredScope - The preferred scope when audio is enabled
 * @returns The scope to use: "video" if audio disabled, otherwise the preferred scope
 * 
 * @example
 * const scope = getSmartAdjustScope(audioEnabled, "all"); // "all" or "video"
 */
export function getSmartAdjustScope(
    audioEnabled: boolean,
    preferredScope: SmartAdjustScope = "all"
): SmartAdjustScope {
    if (!audioEnabled) {
        return "video";
    }
    return preferredScope;
}

/**
 * Get the label for smart adjust scope
 * 
 * @param scope - The scope value
 * @param audioEnabled - Whether audio features are enabled
 * @returns The display label for the scope
 */
export function getSmartAdjustScopeLabel(
    scope: SmartAdjustScope,
    audioEnabled: boolean
): string {
    if (!audioEnabled && scope === "all") {
        return "仅画面（镜头/时长/转场）";
    }
    
    switch (scope) {
        case "all":
            return "全部（画面 + 音频）";
        case "video":
            return "仅画面（镜头/时长/转场）";
        case "audio":
            return "仅音频（配音/配乐/音效）";
        default:
            return "仅画面（镜头/时长/转场）";
    }
}

/**
 * Get the description for planning scope
 * 
 * @param scope - The scope value
 * @param audioEnabled - Whether audio features are enabled
 * @returns The description text
 */
export function getPlanningScopeDescription(
    scope: SmartAdjustScope,
    audioEnabled: boolean
): string {
    if (!audioEnabled && scope === "all") {
        return "仅画面规划";
    }
    
    switch (scope) {
        case "all":
            return "画面 + 声音规划";
        case "video":
            return "镜头 / 时长 / 转场";
        case "audio":
            return "配音 / 配乐 / 音效";
        default:
            return "镜头 / 时长 / 转场";
    }
}
