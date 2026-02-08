import { useState, useCallback } from "react";

interface UseCharacterSelectionReturn {
    selectedId: string | null;
    hoveredId: string | null;
    setSelectedId: (id: string | null) => void;
    setHoveredId: (id: string | null) => void;
    isSelected: (id: string) => boolean;
    isHovered: (id: string) => boolean;
    handleSelect: (id: string) => void;
    handleHover: (id: string | null) => void;
    clearSelection: () => void;
}

/**
 * Custom hook for managing character selection and hover states
 */
export function useCharacterSelection(initialSelectedId?: string | null): UseCharacterSelectionReturn {
    const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const isSelected = useCallback((id: string) => selectedId === id, [selectedId]);
    const isHovered = useCallback((id: string) => hoveredId === id, [hoveredId]);

    const handleSelect = useCallback((id: string) => {
        setSelectedId(id);
    }, []);

    const handleHover = useCallback((id: string | null) => {
        setHoveredId(id);
    }, []);

    const clearSelection = useCallback(() => {
        setSelectedId(null);
    }, []);

    return {
        selectedId,
        hoveredId,
        setSelectedId,
        setHoveredId,
        isSelected,
        isHovered,
        handleSelect,
        handleHover,
        clearSelection,
    };
}
