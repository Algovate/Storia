import { useCallback, useEffect, useRef } from "react";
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
    // Track the last URL panelId we've seen to detect actual URL changes
    const lastUrlPanelIdRef = useRef<string | null>(null);

    // Read from URL: only when URL actually changes (not when selectedPanelId changes)
    // This prevents the race condition where URL sync hasn't completed yet
    // When user clicks a panel, selectedPanelId changes, but URL hasn't updated yet
    useEffect(() => {
        const panelIdFromUrl = searchParams.get(paramKey);
        // Only update if URL panelId actually changed (not just selectedPanelId)
        if (panelIdFromUrl === lastUrlPanelIdRef.current) return;
        lastUrlPanelIdRef.current = panelIdFromUrl;
        
        if (!panelIdFromUrl) return;
        // If URL panelId matches current state, no update needed (prevents unnecessary updates)
        if (panelIdFromUrl === selectedPanelId) return;
        const panelExists = panels.some((panel) => panel.id === panelIdFromUrl);
        if (panelExists) {
            onSelectPanelId(panelIdFromUrl);
        }
    }, [paramKey, panels, searchParams, selectedPanelId, onSelectPanelId]);

    const syncSelectedPanelToUrl = useCallback((nextPanelId: string | null) => {
        // Use searchParams to maintain consistency with Next.js navigation
        const params = new URLSearchParams(searchParams.toString());
        if (nextPanelId) {
            params.set(paramKey, nextPanelId);
        } else {
            params.delete(paramKey);
        }
        router.replace(`${pathname}?${params.toString()}`);
    }, [paramKey, pathname, router, searchParams]);

    // Sync selectedPanelId to URL
    useEffect(() => {
        if (selectedPanelId) {
            syncSelectedPanelToUrl(selectedPanelId);
        }
    }, [selectedPanelId, syncSelectedPanelToUrl]);

    return {
        syncSelectedPanelToUrl,
    };
}
