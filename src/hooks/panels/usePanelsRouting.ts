import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Panel } from "@/types/episode";

interface UsePanelsRoutingOptions {
    panels: Panel[];
    viewMode: "focus" | "list" | "card";
    onSetViewMode: (mode: "focus" | "list" | "card") => void;
    onSelectPanelId: (panelId: string) => void;
    onSceneHighlight?: (payload: { sceneId: string; total: number }) => void;
}

/**
 * Hook to sync view mode and scene highlighting between URL and state.
 * 
 * Key design principles:
 * 1. URL → State: Only when URL actually changes (external navigation, browser back/forward)
 * 2. State → URL: When user changes view mode (internal state change)
 * 3. Prevent race conditions: Don't read from URL when we're in the process of writing to it
 */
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

    // Track the last URL view mode we've seen to detect actual URL changes
    const lastUrlViewModeRef = useRef<string | null>(null);
    // Track if we're currently syncing state to URL (to prevent reading back during sync)
    const isSyncingViewModeToUrlRef = useRef(false);
    // Track the last view mode we synced to URL to avoid redundant updates
    const lastSyncedViewModeRef = useRef<"focus" | "list" | "card" | null>(null);
    // Store current viewMode in a ref to avoid dependency issues
    const viewModeRef = useRef<"focus" | "list" | "card">(viewMode);

    // Keep ref in sync with prop
    useEffect(() => {
        viewModeRef.current = viewMode;
    }, [viewMode]);

    const highlightSceneId = searchParams.get("highlightScene");
    const viewParam = searchParams.get("view");

    // Read view mode from URL: only when URL actually changes (external navigation)
    // CRITICAL: Do NOT include viewMode in dependencies - this causes race conditions
    // When user changes view mode, viewMode changes, triggering URL sync (async),
    // but this effect would also run and potentially read the old URL value.
    // biome-ignore lint/correctness/useExhaustiveDependencies: viewMode is intentionally excluded
    // to prevent race conditions. We use viewModeRef.current to access the current value,
    // which is kept in sync via a separate useEffect above.
    useEffect(() => {
        if (!viewParam) return;

        // Skip if we're currently syncing state to URL (prevent reading back during sync)
        if (isSyncingViewModeToUrlRef.current) return;

        // Only update if URL view mode actually changed
        if (viewParam === lastUrlViewModeRef.current) return;
        lastUrlViewModeRef.current = viewParam;

        // Validate view mode value
        if (viewParam === "focus" || viewParam === "list" || viewParam === "card") {
            // Use ref to get current viewMode without adding it as a dependency
            if (viewParam === viewModeRef.current) return;
            onSetViewMode(viewParam);
        }
    }, [viewParam, onSetViewMode]);

    // Store callbacks in refs to avoid dependency issues
    const onSelectPanelIdRef = useRef(onSelectPanelId);
    onSelectPanelIdRef.current = onSelectPanelId;
    const onSceneHighlightRef = useRef(onSceneHighlight);
    onSceneHighlightRef.current = onSceneHighlight;

    // Track handled scene highlights to prevent re-processing
    const handledSceneRef = useRef<string | null>(null);

    // Handle scene highlighting from URL
    useEffect(() => {
        if (!highlightSceneId || panels.length === 0) return;

        // Skip if we've already handled this scene highlight
        if (handledSceneRef.current === highlightSceneId) return;

        const scenePanels = panels.filter((panel) => panel.sceneId === highlightSceneId);
        if (scenePanels.length === 0) return;

        const firstPanel = scenePanels[0];
        if (firstPanel?.id) {
            handledSceneRef.current = highlightSceneId;
            onSelectPanelIdRef.current(firstPanel.id);
            onSceneHighlightRef.current?.({ sceneId: highlightSceneId, total: scenePanels.length });
        }
    }, [highlightSceneId, panels]);

    const syncViewMode = useCallback((nextMode: "focus" | "list" | "card") => {
        // Skip if already synced (avoid redundant URL updates)
        if (nextMode === lastSyncedViewModeRef.current) return;

        // Mark that we're syncing to prevent reading back during sync
        isSyncingViewModeToUrlRef.current = true;
        lastSyncedViewModeRef.current = nextMode;

        // Update lastUrlViewModeRef immediately to prevent the read effect from running
        // This ensures that when the URL updates, we don't read it back as a "change"
        lastUrlViewModeRef.current = nextMode;

        // Use searchParams to maintain consistency with Next.js navigation
        const params = new URLSearchParams(searchParams.toString());
        params.set("view", nextMode);

        router.replace(`${pathname}?${params.toString()}`);

        // Reset sync flag after URL update completes
        // Use requestAnimationFrame to ensure this runs after the URL update
        requestAnimationFrame(() => {
            isSyncingViewModeToUrlRef.current = false;
        });
    }, [pathname, router, searchParams]);

    // Sync viewMode to URL when it changes (user interaction)
    useEffect(() => {
        syncViewMode(viewMode);
    }, [viewMode, syncViewMode]);

    return {
        syncViewMode,
    };
}
