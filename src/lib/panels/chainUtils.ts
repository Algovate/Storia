/**
 * Chain Utilities - Functions for managing panel continuation chains
 */

import prisma from "@/lib/db";
export {
    getChainPanels,
    getContinuationChainContext,
    validateChainEndFrames
} from "./chainCalculation";

/**
 * Handle chain cascade when a panel is deleted
 * Strategy: Re-link subsequent panels to the deleted panel's predecessor (re-chain)
 * 
 * Before: [P1] → [P2] → [P3]  (P3.previousPanelId = P2.id)
 * Delete P2:
 * After:  [P1] → [P3]         (P3.previousPanelId = P1.id)
 */
export async function handleChainOnPanelDelete(panelId: string): Promise<void> {
    const panelToDelete = await prisma.panel.findUnique({
        where: { id: panelId },
        select: { previousPanelId: true }
    });

    if (!panelToDelete) return;

    // Update all panels that reference this panel as their predecessor
    await prisma.panel.updateMany({
        where: { previousPanelId: panelId },
        data: {
            previousPanelId: panelToDelete.previousPanelId,
            // If no new predecessor, clear chain type
            ...(panelToDelete.previousPanelId ? {} : { chainType: null })
        }
    });
}
