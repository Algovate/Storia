import type { PanelChainType } from "@/types/episode";

export function isContinuationChain(panel: {
    chainType?: PanelChainType | null;
    previousPanelId?: string | null;
}): boolean {
    if (panel.chainType) {
        return panel.chainType === "CONTINUATION";
    }
    return !!panel.previousPanelId;
}
