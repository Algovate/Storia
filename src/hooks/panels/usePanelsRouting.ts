import { useCallback, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Panel } from "@/types/episode";

interface UsePanelsRoutingOptions {
    panels: Panel[];
    viewMode: "focus" | "list" | "card";
    onSetViewMode: (mode: "focus" | "list" | "card") => void;
    onSelectPanelId: (panelId: string) => void;
    onSceneHighlight?: (payload: { sceneId: string; total: number }) => void;
}

export function usePanelsRouting({
    panels,
    viewMode,
    onSetViewMode,
    onSelectPanelId,
    onSceneHighlight,
}: UsePanelsRoutingOptions) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const highlightSceneId = searchParams.get("highlightScene");
    const viewParam = searchParams.get("view");

    useEffect(() => {
        if (!viewParam) return;
        if (viewParam === "focus" || viewParam === "list" || viewParam === "card") {
            onSetViewMode(viewParam);
        }
    }, [viewParam, onSetViewMode]);

    useEffect(() => {
        if (!highlightSceneId || panels.length === 0) return;

        const scenePanels = panels.filter((panel) => panel.sceneId === highlightSceneId);
        if (scenePanels.length === 0) return;

        const firstPanel = scenePanels[0];
        if (firstPanel?.id) {
            onSelectPanelId(firstPanel.id);
            onSceneHighlight?.({ sceneId: highlightSceneId, total: scenePanels.length });
        }
    }, [highlightSceneId, panels, onSelectPanelId, onSceneHighlight]);

    const syncViewMode = useCallback((nextMode: "focus" | "list" | "card") => {
        const params = new URLSearchParams(window.location.search);
        params.set("view", nextMode);
        router.replace(`${pathname}?${params.toString()}`);
    }, [pathname, router]);

    useEffect(() => {
        syncViewMode(viewMode);
    }, [syncViewMode, viewMode]);

    return {
        syncViewMode,
    };
}
