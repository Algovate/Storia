/**
 * Utility functions for determining reference image type for video generation
 */

/**
 * Determines the reference image type label based on panel and episode configuration
 * @param panel Panel with shotTimelineGridImageUrl
 * @param episode Episode with referenceStrategy
 * @returns Human-readable label for the reference image type
 */
export function getReferenceImageTypeLabel(
    panel: { shotTimelineGridImageUrl?: string | null },
    episode?: { referenceStrategy?: string | null } | null
): string {
    // Priority 1: Shot Timeline Grid
    if (panel.shotTimelineGridImageUrl) {
        return "Shot Timeline Grid";
    }

    // Priority 2: SMART_GRID strategy
    if (episode?.referenceStrategy === "SMART_GRID") {
        return "SMART_GRID (composite grid)";
    }

    if (episode?.referenceStrategy === "MULTI_REFERENCE") {
        return "MULTI_REFERENCE (independent refs)";
    }

    if (episode?.referenceStrategy === "OMNI_REF") {
        return "OMNI_REF (structured prompt)";
    }

    // Priority 3: Start Frame (default)
    return "Start Frame";
}
