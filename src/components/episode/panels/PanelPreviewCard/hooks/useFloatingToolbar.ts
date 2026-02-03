import { useState, useRef } from "react";

interface ToolbarPosition {
    x: number;
    y: number;
}

export function useFloatingToolbar(initialPos: ToolbarPosition = { x: 50, y: 82 }) {
    const containerRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{ startX: number; startY: number; startXPercent: number; startYPercent: number } | null>(null);
    const [toolbarPos, setToolbarPos] = useState(initialPos);
    const [isSummaryVisible, setIsSummaryVisible] = useState(false);

    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

    const handleToolbarPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!containerRef.current) return;
        dragStateRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            startXPercent: toolbarPos.x,
            startYPercent: toolbarPos.y,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
    };

    const handleToolbarPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!containerRef.current || !dragStateRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const deltaX = event.clientX - dragStateRef.current.startX;
        const deltaY = event.clientY - dragStateRef.current.startY;
        const startX = (dragStateRef.current.startXPercent / 100) * rect.width;
        const startY = (dragStateRef.current.startYPercent / 100) * rect.height;

        // Limits vary slightly based on summary visibility
        const maxX = isSummaryVisible ? 60 : 95;
        const maxY = isSummaryVisible ? 84 : 95;

        const nextX = clamp(((startX + deltaX) / rect.width) * 100, 5, maxX);
        const nextY = clamp(((startY + deltaY) / rect.height) * 100, 8, maxY);
        setToolbarPos({ x: nextX, y: nextY });
    };

    const handleToolbarPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        if (dragStateRef.current) {
            dragStateRef.current = null;
        }
        event.currentTarget.releasePointerCapture(event.pointerId);
    };

    return {
        containerRef,
        toolbarPos,
        isSummaryVisible,
        setIsSummaryVisible,
        handleToolbarPointerDown,
        handleToolbarPointerMove,
        handleToolbarPointerUp
    };
}
