/**
 * Audio-related utility functions
 */

type SmartAdjustScope = "all" | "video" | "audio";

/**
 * Get the effective audio enabled status, handling loading state
 * During loading, defaults to true to avoid UI flicker
 * 
 * @param audioEnabled - Whether audio features are enabled
 * @param isLoading - Whether audio settings are currently loading
 * @returns The effective audio enabled status (true during loading, otherwise actual value)
 * 
 * @example
 * const effective = getEffectiveAudioEnabled(audioEnabled, isLoading);
 */
export function getEffectiveAudioEnabled(
    audioEnabled: boolean,
    isLoading: boolean
): boolean {
    // During loading, default to true to show optimistic UI
    // This prevents flicker when the actual value is false
    return isLoading ? true : audioEnabled;
}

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
