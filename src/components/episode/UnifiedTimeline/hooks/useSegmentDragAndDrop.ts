import { useRef, useCallback } from "react";
import type { Panel } from "@/types/episode";
import type { SegmentMeta } from "../types";

interface UseSegmentDragAndDropProps {
    panels: Panel[];
    onUpdateSegment: (segmentId: string, updates: { startPanelId: string; endPanelId: string }) => void;
}

export function useSegmentDragAndDrop({
    panels,
    onUpdateSegment,
}: UseSegmentDragAndDropProps) {
    const draggedSegmentRef = useRef<SegmentMeta | null>(null);

    const handleSegmentDragStart = useCallback((segment: SegmentMeta, e: React.DragEvent) => {
        draggedSegmentRef.current = segment;
        e.dataTransfer.effectAllowed = "move";
        // Set a custom type to distinguish from panel dragging
        e.dataTransfer.setData("application/x-storia-segment", segment.segmentId);
    }, []);

    const handleSegmentDragOver = useCallback((e: React.DragEvent) => {
        if (draggedSegmentRef.current) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
        }
    }, []);

    const handleSegmentDrop = useCallback((targetPanelIndex: number, e: React.DragEvent) => {
        if (!draggedSegmentRef.current) return;

        e.preventDefault();
        const segment = draggedSegmentRef.current;

        // Calculate the shift
        const originalStartIndex = segment.startIndex;
        const shift = targetPanelIndex - originalStartIndex;

        if (shift === 0) {
            draggedSegmentRef.current = null;
            return;
        }

        // Calculate new indices
        let newStartIndex = segment.startIndex + shift;
        let newEndIndex = segment.endIndex + shift;

        // Clamp to bounds
        const maxIndex = panels.length - 1;

        // If moving left would go below 0
        if (newStartIndex < 0) {
            const correction = 0 - newStartIndex;
            newStartIndex += correction;
            newEndIndex += correction;
        }

        // If moving right would go beyond bounds
        if (newEndIndex > maxIndex) {
            const correction = maxIndex - newEndIndex;
            newStartIndex += correction;
            newEndIndex += correction;
        }

        // Get IDs
        const newStartPanel = panels[newStartIndex];
        const newEndPanel = panels[newEndIndex];

        if (newStartPanel && newEndPanel) {
            onUpdateSegment(segment.segmentId, {
                startPanelId: newStartPanel.id,
                endPanelId: newEndPanel.id
            });
        }

        draggedSegmentRef.current = null;
    }, [panels, onUpdateSegment]);

    return {
        handleSegmentDragStart,
        handleSegmentDragOver,
        handleSegmentDrop,
        isDraggingSegment: !!draggedSegmentRef.current
    };
}
