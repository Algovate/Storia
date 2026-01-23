import { useState, useEffect } from 'react';
import type { Panel } from '@/types/episode';
import type { ShotTimelinePlan } from '@/types/keyframes';

/**
 * Parses shot timeline plan from panel's JSON string
 * Returns null if parsing fails or plan is invalid
 * 
 * Note: This function is used in client-side hooks, so it uses console.error
 * instead of logger to avoid Node.js dependencies in the client bundle.
 */
export function parseShotTimelinePlan(planJson: string | null | undefined): ShotTimelinePlan | null {
    if (!planJson) return null;
    
    try {
        const parsedPlan = JSON.parse(planJson) as ShotTimelinePlan;
        if (parsedPlan && typeof parsedPlan.phaseCount === 'number') {
            return parsedPlan;
        }
        return null;
    } catch (error) {
        // Use console.error for client-side code (logger requires Node.js fs module)
        console.error('[parseShotTimelinePlan] Failed to parse plan JSON:', error);
        return null;
    }
}

/**
 * Hook to synchronize shot timeline state (plan and grid image) between panel data and props
 * 
 * Rules:
 * - Props take precedence over panel data
 * - State is cleared when switching panels
 * - Handles parsing of panel.shotTimelinePlanJson
 */
export function useShotTimelineStateSync({
    panel,
    shotTimelinePlan: propPlan,
    shotTimelineGridImage: propGridImage,
}: {
    panel: Panel;
    shotTimelinePlan?: ShotTimelinePlan | null;
    shotTimelineGridImage?: string | null;
}) {
    const [localPlan, setLocalPlan] = useState<ShotTimelinePlan | null>(propPlan || null);
    const [localGridImage, setLocalGridImage] = useState<string | null>(propGridImage || null);

    // Sync state when panel changes or props update
    // Use panel.id as primary dependency to ensure proper sync when switching panels
    // Props take precedence over panel data
    useEffect(() => {
        // Sync grid image: props take precedence, fallback to panel data
        if (propGridImage) {
            setLocalGridImage(propGridImage);
        } else if (panel.shotTimelineGridImageUrl) {
            setLocalGridImage(panel.shotTimelineGridImageUrl);
        } else {
            // Clear grid image when switching to a panel without one
            setLocalGridImage(null);
        }

        // Sync plan: props take precedence, fallback to panel data
        if (propPlan) {
            setLocalPlan(propPlan);
        } else {
            const parsedPlan = parseShotTimelinePlan(panel.shotTimelinePlanJson);
            setLocalPlan(parsedPlan);
        }
    }, [
        // biome-ignore lint/correctness/useExhaustiveDependencies: panel.id is intentionally included
        // to ensure state sync when switching panels, even if panel data fields haven't changed
        panel.id,
        panel.shotTimelineGridImageUrl,
        panel.shotTimelinePlanJson,
        propPlan,
        propGridImage,
    ]);

    return {
        plan: localPlan,
        gridImage: localGridImage,
        setPlan: setLocalPlan,
        setGridImage: setLocalGridImage,
    };
}
