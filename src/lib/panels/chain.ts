import type { PanelChainType } from "@/types/episode";

export function isContinuationChain(
    panel: {
        chainType?: PanelChainType | null;
        previousPanelId?: string | null;
    },
    previousPanel?: {
        id?: string | null;
    }
): boolean {
    if (panel.chainType !== "CONTINUATION") return false;
    if (!panel.previousPanelId) return false;
    if (!previousPanel) return false;
    if (previousPanel.id && previousPanel.id !== panel.previousPanelId) return false;
    return true;
}

export function isContinuationChainVerified(
    panel: {
        chainType?: PanelChainType | null;
        previousPanelId?: string | null;
        imageUrl?: string | null;
    },
    previousPanel?: {
        id?: string | null;
        endImageUrl?: string | null;
    }
): boolean {
    if (!isContinuationChain(panel, previousPanel)) return false;
    if (!previousPanel?.endImageUrl || !panel.imageUrl) return false;
    return previousPanel.endImageUrl === panel.imageUrl;
}
