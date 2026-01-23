import { useCallback, useState } from "react";

export function usePanelsDialogs() {
    const [isPlanDrawerOpen, setIsPlanDrawerOpen] = useState(false);
    const [isResourceLibraryOpen, setIsResourceLibraryOpen] = useState(false);
    const [highlightCharacterId, setHighlightCharacterId] = useState<string | null>(null);
    const [highlightItemId, setHighlightItemId] = useState<string | null>(null);

    const openResourceLibrary = useCallback((payload?: { characterId?: string; itemId?: string }) => {
        if (payload?.characterId) {
            setHighlightCharacterId(payload.characterId);
        }
        if (payload?.itemId) {
            setHighlightItemId(payload.itemId);
        }
        setIsResourceLibraryOpen(true);
    }, []);

    const closeResourceLibrary = useCallback(() => {
        setIsResourceLibraryOpen(false);
        setHighlightCharacterId(null);
        setHighlightItemId(null);
    }, []);

    const handleResourceLibraryOpenChange = useCallback((open: boolean) => {
        if (open) {
            setIsResourceLibraryOpen(true);
            return;
        }
        closeResourceLibrary();
    }, [closeResourceLibrary]);

    return {
        isPlanDrawerOpen,
        setIsPlanDrawerOpen,
        isResourceLibraryOpen,
        setIsResourceLibraryOpen,
        handleResourceLibraryOpenChange,
        highlightCharacterId,
        highlightItemId,
        openResourceLibrary,
        closeResourceLibrary,
        setHighlightCharacterId,
        setHighlightItemId,
    };
}
