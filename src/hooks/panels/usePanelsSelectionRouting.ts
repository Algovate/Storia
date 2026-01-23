import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Panel } from "@/types/episode";

interface UsePanelsSelectionRoutingOptions {
    panels: Panel[];
    selectedPanelId: string | null;
    onSelectPanelId: (panelId: string) => void;
    paramKey?: string;
}

/**
 * Hook to sync panel selection between URL and state.
 * 
 * Key design principles:
 * 1. URL → State: Only when URL actually changes (external navigation, browser back/forward)
 * 2. State → URL: When user clicks a panel (internal state change)
 * 3. Prevent race conditions: Don't read from URL when we're in the process of writing to it
 */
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
    // Track if we're currently syncing state to URL (to prevent reading back during sync)
    const isSyncingToUrlRef = useRef(false);
    // Track the last panelId we synced to URL to avoid redundant updates
    const lastSyncedPanelIdRef = useRef<string | null>(null);
    // Store current selectedPanelId in a ref to avoid dependency issues
    const selectedPanelIdRef = useRef<string | null>(selectedPanelId);
    
    // Keep ref in sync with prop
    useEffect(() => {
        selectedPanelIdRef.current = selectedPanelId;
    }, [selectedPanelId]);

    // Read from URL: only when URL actually changes (external navigation, browser back/forward)
    // CRITICAL: Do NOT include selectedPanelId in dependencies - this causes race conditions
    // When user clicks a panel, selectedPanelId changes, triggering URL sync (async),
    // but this effect would also run and potentially read the old URL value.
    // We use selectedPanelIdRef to access the current value without adding it as a dependency.
    // biome-ignore lint/correctness/useExhaustiveDependencies: selectedPanelId is intentionally excluded
    // to prevent race conditions. We use selectedPanelIdRef.current to access the current value,
    // which is kept in sync via a separate useEffect above.
    useEffect(() => {
        const panelIdFromUrl = searchParams.get(paramKey);
        
        // Skip if we're currently syncing state to URL (prevent reading back during sync)
        if (isSyncingToUrlRef.current) return;
        
        // Only update if URL panelId actually changed (not just selectedPanelId)
        if (panelIdFromUrl === lastUrlPanelIdRef.current) return;
        lastUrlPanelIdRef.current = panelIdFromUrl;
        
        if (!panelIdFromUrl) return;
        
        // Use ref to get current selectedPanelId without adding it as a dependency
        // This allows us to check if URL matches current state without triggering re-runs
        if (panelIdFromUrl === selectedPanelIdRef.current) return;
        
        // Verify panel exists before selecting
        const panelExists = panels.some((panel) => panel.id === panelIdFromUrl);
        if (panelExists) {
            onSelectPanelId(panelIdFromUrl);
        }
    }, [paramKey, panels, searchParams, onSelectPanelId]);

    const syncSelectedPanelToUrl = useCallback((nextPanelId: string | null) => {
        // Skip if already synced (avoid redundant URL updates)
        if (nextPanelId === lastSyncedPanelIdRef.current) return;
        
        // Mark that we're syncing to prevent reading back during sync
        isSyncingToUrlRef.current = true;
        lastSyncedPanelIdRef.current = nextPanelId;
        
        // Update lastUrlPanelIdRef immediately to prevent the read effect from running
        // This ensures that when the URL updates, we don't read it back as a "change"
        lastUrlPanelIdRef.current = nextPanelId;
        
        // Use searchParams to maintain consistency with Next.js navigation
        const params = new URLSearchParams(searchParams.toString());
        if (nextPanelId) {
            params.set(paramKey, nextPanelId);
        } else {
            params.delete(paramKey);
        }
        
        router.replace(`${pathname}?${params.toString()}`);
        
        // Reset sync flag after URL update completes
        // Use requestAnimationFrame to ensure this runs after the URL update
        requestAnimationFrame(() => {
            isSyncingToUrlRef.current = false;
        });
    }, [paramKey, pathname, router, searchParams]);

    // Sync selectedPanelId to URL when it changes (user interaction)
    useEffect(() => {
        if (selectedPanelId) {
            syncSelectedPanelToUrl(selectedPanelId);
        }
    }, [selectedPanelId, syncSelectedPanelToUrl]);

    return {
        syncSelectedPanelToUrl,
    };
}
