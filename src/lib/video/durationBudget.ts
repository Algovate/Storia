import { clamp } from "@/lib/ai/aiResponseParser";
import { getRecommendedDuration } from "@/lib/config/rhythm";
import { getVideoConfig } from "@/lib/config/server";

export interface DurationBudgetPanel {
    id: string;
    order: number;
    rhythmTag: string | null;
    isExtension: boolean;
    isSceneStart: boolean;
    isSceneEnd: boolean;
    currentConfig: {
        duration: number | null;
    } | null;
    durationLocked?: boolean | null;
    minSpeechDuration?: number;
}

interface BudgetItem {
    panelId: string;
    min: number;
    max: number;
    weight: number;
    duration: number;
    fixed: boolean;
}



function getBudgetBounds(panel: DurationBudgetPanel, base: number): { min: number; max: number } {
    const config = getVideoConfig().durations;

    if (panel.isExtension) {
        return { min: config.extension_min, max: config.extension_max };
    }

    let minMultiplier = 0.6;
    let maxMultiplier = 2.0;

    if (panel.rhythmTag === "fast" || panel.rhythmTag === "pause") {
        minMultiplier = config.fast_rhythm_multiplier;
        maxMultiplier = 1.6; // We might want to externalize this too later
    }
    if (panel.rhythmTag === "slow" || panel.rhythmTag === "dramatic") {
        minMultiplier = config.slow_rhythm_multiplier;
        maxMultiplier = 2.5;
    }

    let min = clamp(base * minMultiplier, config.default_min, config.default_max);
    let max = clamp(base * maxMultiplier, config.default_min, config.default_max);

    if (panel.isSceneStart || panel.isSceneEnd) {
        min = clamp(min + 1, config.default_min, config.default_max);
        max = clamp(max + 5, config.default_min, config.default_max);
    }

    // Speech constraint enforcement
    if (panel.minSpeechDuration && panel.minSpeechDuration > 0) {
        // Ensure minimum includes speech length plus a small buffer (e.g. 0.5s)
        const speechMin = Math.min(panel.minSpeechDuration + 0.5, config.default_max);
        min = Math.max(min, speechMin);

        // Ensure max is at least equal to min (speech overrides rhythm upper bounds if needed)
        max = Math.max(max, min);
    }

    if (min > max) {
        min = max;
    }

    return { min, max };
}

function distributeDelta(items: BudgetItem[], target: number, buffer: number): void {
    const total = items.reduce((sum, item) => sum + item.duration, 0);
    let delta = target - total;

    let iterations = 0;
    while (Math.abs(delta) > buffer && iterations < 10) {
        const candidates = items.filter(item =>
            delta > 0 ? item.duration < item.max - 0.01 : item.duration > item.min + 0.01
        );
        if (candidates.length === 0) break;

        const perItem = delta / candidates.length;
        let applied = 0;
        for (const item of candidates) {
            const before = item.duration;
            const after = clamp(before + perItem, item.min, item.max);
            item.duration = after;
            applied += (after - before);
        }
        delta -= applied;
        iterations += 1;
    }
}

export function buildDurationBudget(
    panels: DurationBudgetPanel[],
    targetDuration: number,
    bufferSeconds: number = 2
): {
    byPanelId: Record<string, number>;
    total: number;
    fixedTotal: number;
} {
    const items: BudgetItem[] = panels.map(panel => {
        const currentConfig = panel.currentConfig;
        const locked = !!panel.durationLocked && currentConfig !== null && currentConfig.duration !== null;
        const base = panel.isExtension ? 45 : getRecommendedDuration(panel.rhythmTag);
        const adjustedBase = base + (panel.isSceneStart || panel.isSceneEnd ? 2 : 0);
        const { min, max } = getBudgetBounds(panel, adjustedBase);
        const lockedDuration = locked && currentConfig !== null && currentConfig.duration !== null
            ? currentConfig.duration
            : null;

        return {
            panelId: panel.id,
            min,
            max,
            weight: Math.max(1, adjustedBase),
            duration: lockedDuration !== null
                ? clamp(lockedDuration, min, max)
                : 0,
            fixed: locked,
        };
    });

    const fixedTotal = items.filter(item => item.fixed).reduce((sum, item) => sum + item.duration, 0);
    const adjustable = items.filter(item => !item.fixed);

    if (adjustable.length === 0) {
        const byPanelId = Object.fromEntries(items.map(item => [item.panelId, roundDuration(item.duration)]));
        return { byPanelId, total: fixedTotal, fixedTotal };
    }

    let minTotal = adjustable.reduce((sum, item) => sum + item.min, 0);
    let maxTotal = adjustable.reduce((sum, item) => sum + item.max, 0);
    const budget = targetDuration - fixedTotal;
    const config = getVideoConfig().durations;

    // Relax bounds when the target falls outside constraints to avoid large drift.
    if (budget < minTotal) {
        adjustable.forEach(item => {
            item.min = config.default_min;
        });
        minTotal = adjustable.reduce((sum, item) => sum + item.min, 0);
        maxTotal = adjustable.reduce((sum, item) => sum + item.max, 0);
    } else if (budget > maxTotal) {
        adjustable.forEach(item => {
            item.max = config.default_max;
        });
        minTotal = adjustable.reduce((sum, item) => sum + item.min, 0);
        maxTotal = adjustable.reduce((sum, item) => sum + item.max, 0);
    }

    if (budget <= minTotal) {
        adjustable.forEach(item => { item.duration = item.min; });
    } else if (budget >= maxTotal) {
        adjustable.forEach(item => { item.duration = item.max; });
    } else {
        const weightSum = adjustable.reduce((sum, item) => sum + item.weight, 0);
        for (const item of adjustable) {
            const initial = budget * (item.weight / weightSum);
            item.duration = clamp(initial, item.min, item.max);
        }

        distributeDelta(adjustable, budget, bufferSeconds);
    }

    const byPanelId = Object.fromEntries(items.map(item => [item.panelId, roundDuration(item.duration)]));
    const total = items.reduce((sum, item) => sum + byPanelId[item.panelId], 0);

    return { byPanelId, total, fixedTotal };
}

function roundDuration(value: number): number {
    return Math.round(value * 100) / 100;
}
