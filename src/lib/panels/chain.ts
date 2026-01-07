import type { PanelChainType } from "@/types/episode";

export function isContinuationChain(panel: {
    chainType?: PanelChainType | null;
    previousPanelId?: string | null;
}): boolean {
    // Explicitly check chainType first
    if (panel.chainType === "CONTINUATION") {
        return true;
    }
    if (panel.chainType === "SEGMENTED") {
        return false; // Segmented chains are not continuation chains
    }
    // Fallback to previousPanelId check when chainType is null/undefined
    return !!panel.previousPanelId;
}
