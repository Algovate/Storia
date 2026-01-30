import { useRef } from "react";
import type { Panel } from "@/types/episode";

interface UsePanelDragAndDropProps {
    panels: Panel[];
    onReorder?: (newOrder: Panel[]) => void;
    isDisabled?: boolean;
}

export function usePanelDragAndDrop({
    panels,
    onReorder,
    isDisabled = false,
}: UsePanelDragAndDropProps) {
    const dragStartIndex = useRef<number | null>(null);

    const getDragProps = (index: number) => ({
        draggable: !!onReorder && !isDisabled,
        onDragStart: () => {
            if (onReorder && !isDisabled) {
                dragStartIndex.current = index;
            }
        },
        onDragOver: (e: React.DragEvent) => {
            if (onReorder && !isDisabled && dragStartIndex.current !== null) {
                e.preventDefault(); // allow drop
            }
        },
        onDrop: (e: React.DragEvent) => {
            if (onReorder && !isDisabled && dragStartIndex.current !== null) {
                e.preventDefault();
                const startIdx = dragStartIndex.current;
                const endIdx = index;

                if (startIdx !== endIdx) {
                    const newPanels = [...panels];
                    const [removed] = newPanels.splice(startIdx, 1);
                    newPanels.splice(endIdx, 0, removed);
                    onReorder(newPanels);
                }
                dragStartIndex.current = null;
            }
        },
        onDragEnd: () => {
            dragStartIndex.current = null;
        },
    });

    return { getDragProps };
}
