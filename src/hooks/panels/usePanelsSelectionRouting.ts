import { useCallback, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Panel } from "@/types/episode";

interface UsePanelsSelectionRoutingOptions {
    panels: Panel[];
    selectedPanelId: string | null;
    onSelectPanelId: (panelId: string) => void;
    paramKey?: string;
}

export function usePanelsSelectionRouting({
    panels,
    selectedPanelId,
    onSelectPanelId,
    paramKey = "panelId",
}: UsePanelsSelectionRoutingOptions) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const panelIdFromUrl = searchParams.get(paramKey);
        if (!panelIdFromUrl) return;
        if (panelIdFromUrl === selectedPanelId) return;
        const panelExists = panels.some((panel) => panel.id === panelIdFromUrl);
        if (panelExists) {
            onSelectPanelId(panelIdFromUrl);
        }
    }, [paramKey, panels, searchParams, selectedPanelId, onSelectPanelId]);

    const syncSelectedPanelToUrl = useCallback((nextPanelId: string | null) => {
        const params = new URLSearchParams(window.location.search);
        if (nextPanelId) {
            params.set(paramKey, nextPanelId);
        } else {
            params.delete(paramKey);
        }
        router.replace(`${pathname}?${params.toString()}`);
    }, [paramKey, pathname, router]);

    useEffect(() => {
        if (selectedPanelId) {
            syncSelectedPanelToUrl(selectedPanelId);
        }
    }, [selectedPanelId, syncSelectedPanelToUrl]);

    return {
        syncSelectedPanelToUrl,
    };
}
