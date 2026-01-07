/**
 * Chain Utilities - Functions for managing panel continuation chains
 */

import prisma from "@/lib/db";
import type { PanelChainType } from "@/types/episode";
import type { ContinuationChainContext, ChainValidationResult } from "@/types/chain";
import { isContinuationChain } from "./chain";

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

/**
 * Get the full continuation chain for a panel
 * Traverses backwards to find chain head, then forward to collect all chain members
 */
export function getChainPanels<T extends {
    id: string;
    previousPanelId?: string | null;
    chainType?: PanelChainType | null;
}>(
    panelId: string,
    allPanels: T[]
): T[] {
    const panelMap = new Map(allPanels.map(p => [p.id, p]));
    const panel = panelMap.get(panelId);

    if (!panel) return [];

    // Find chain head by traversing backwards
    let head = panel;
    while (head.previousPanelId && panelMap.has(head.previousPanelId)) {
        const prev = panelMap.get(head.previousPanelId)!;
        // Stop if the previous panel is not a continuation relationship
        if (!isContinuationChain(head, prev)) break;
        head = prev;
    }

    // Collect all chain members by traversing forward
    const chain: T[] = [head];
    const visited = new Set<string>([head.id]);

    // Build a reverse lookup: previousPanelId -> panels that reference it
    const nextPanelsMap = new Map<string, T[]>();
    for (const p of allPanels) {
        if (p.previousPanelId) {
            const prev = panelMap.get(p.previousPanelId);
            if (isContinuationChain(p, prev)) {
                const existing = nextPanelsMap.get(p.previousPanelId) || [];
                existing.push(p);
                nextPanelsMap.set(p.previousPanelId, existing);
            }
        }
    }

    // Traverse forward to collect chain members
    let current = head;
    while (true) {
        const nextPanels = nextPanelsMap.get(current.id) || [];
        const next = nextPanels.find(p => !visited.has(p.id));
        if (!next) break;

        chain.push(next);
        visited.add(next.id);
        current = next;
    }

    return chain;
}

/**
 * Get continuation chain context for a panel
 */
export function getContinuationChainContext<T extends {
    id: string;
    previousPanelId?: string | null;
    chainType?: PanelChainType | null;
    action?: string;
    targetVideoDuration?: number | null;
    videoDuration?: number | null;
}>(
    panel: T,
    allPanels: T[]
): ContinuationChainContext {
    const panelMap = new Map(allPanels.map(p => [p.id, p]));
    const isInChain = isContinuationChain(panel, panelMap.get(panel.previousPanelId || "")) ||
        allPanels.some(p => p.previousPanelId === panel.id && isContinuationChain(p, panel));

    if (!isInChain) {
        const duration = panel.targetVideoDuration || panel.videoDuration || 5;
        return {
            isInChain: false,
            isChainHead: false,
            chainHeadId: null,
            chainHeadAction: null,
            chainHeadEnrichment: null,
            positionInChain: 0,
            chainLength: 1,
            chainTotalDuration: duration,
            currentDuration: duration,
            progressRatio: 0.5, // Middle point for standalone panels
            chainPanelIds: [panel.id],
        };
    }

    const chainPanels = getChainPanels(panel.id, allPanels);
    const chainHead = chainPanels[0];
    const position = chainPanels.findIndex(p => p.id === panel.id);

    // Calculate durations
    const durations = chainPanels.map(p => p.targetVideoDuration || p.videoDuration || 5);
    const totalDuration = durations.reduce((sum, d) => sum + d, 0);
    const currentDuration = durations[position] || 5;

    // Calculate progress ratio (time position within chain)
    const durationBefore = durations.slice(0, position).reduce((sum, d) => sum + d, 0);
    const midpoint = durationBefore + currentDuration / 2;
    const progressRatio = totalDuration > 0 ? midpoint / totalDuration : 0.5;

    return {
        isInChain: true,
        isChainHead: position === 0,
        chainHeadId: chainHead.id,
        chainHeadAction: chainHead.action || null,
        chainHeadEnrichment: null, // Would need to be loaded separately if needed
        positionInChain: position,
        chainLength: chainPanels.length,
        chainTotalDuration: totalDuration,
        currentDuration,
        progressRatio,
        chainPanelIds: chainPanels.map(p => p.id),
    };
}

/**
 * Validate that all panels in continuation chains have end frames
 */
export function validateChainEndFrames<T extends {
    id: string;
    previousPanelId?: string | null;
    chainType?: PanelChainType | null;
    useEndFrame?: boolean;
    endImageUrl?: string | null;
}>(
    panels: T[]
): ChainValidationResult {
    const missingEndFrameIds: string[] = [];
    const chainGroups: ChainValidationResult["chainGroups"] = [];
    const processedIds = new Set<string>();

    for (const panel of panels) {
        if (processedIds.has(panel.id)) continue;

        const chainPanels = getChainPanels(panel.id, panels);
        if (chainPanels.length <= 1) continue; // Not a chain

        // Mark all chain panels as processed
        chainPanels.forEach(p => processedIds.add(p.id));

        // Check for missing end frames in chain
        const missing = chainPanels.filter(p => p.useEndFrame && !p.endImageUrl);

        chainGroups.push({
            headId: chainPanels[0].id,
            panelIds: chainPanels.map(p => p.id),
            missingCount: missing.length,
        });

        missing.forEach(p => missingEndFrameIds.push(p.id));
    }

    return {
        valid: missingEndFrameIds.length === 0,
        missingEndFrameIds,
        chainGroups,
    };
}
