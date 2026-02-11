import { useState, useEffect } from "react";
import type { PlanningViewMode } from "@/components/series/planning/PlanningToolbar";

const STORAGE_KEY = "episodes-view-mode";

export function useViewModePreference(seriesId: string): [PlanningViewMode, (mode: PlanningViewMode) => void] {
    const storageKey = `${STORAGE_KEY}-${seriesId}`;

    const [viewMode, setViewModeState] = useState<PlanningViewMode>(() => {
        if (typeof window === "undefined") return "board";

        try {
            const stored = localStorage.getItem(storageKey);
            return (stored === "board" || stored === "list") ? stored : "board";
        } catch {
            return "board";
        }
    });

    const setViewMode = (mode: PlanningViewMode) => {
        setViewModeState(mode);

        try {
            localStorage.setItem(storageKey, mode);
        } catch (error) {
            console.error("Failed to save view mode preference:", error);
        }
    };

    return [viewMode, setViewMode];
}
