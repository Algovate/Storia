"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/infra/utils";
import { PIXELS_PER_SECOND } from "./constants";

export interface DraggableBlockProps {
    startTime: number;
    duration?: number;
    topOffset?: number;
    onUpdate: (newTime: number) => void;
    readOnly?: boolean;
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    title?: string;
    onHover?: (isHovering: boolean) => void;
}

export function DraggableBlock({ startTime, duration = 1, topOffset = 4, onUpdate, readOnly, children, className, style, title, onHover }: DraggableBlockProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState(0);
    const startXRef = useRef(0);
    const startTimeRef = useRef(startTime);

    const width = duration * PIXELS_PER_SECOND;
    const left = startTime * PIXELS_PER_SECOND;

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (readOnly) return;
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
        startXRef.current = e.clientX;
        startTimeRef.current = startTime;
    }, [readOnly, startTime]);

    useEffect(() => {
        if (!isDragging) return;

        const handleMouseMove = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            setDragOffset(deltaX);
        };

        const handleMouseUp = (e: MouseEvent) => {
            const deltaX = e.clientX - startXRef.current;
            const deltaSeconds = deltaX / PIXELS_PER_SECOND;
            const newStartTime = Math.max(0, startTimeRef.current + deltaSeconds);
            onUpdate(newStartTime);
            setIsDragging(false);
            setDragOffset(0);
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, onUpdate]);

    return (
        <div
            className={cn(
                "absolute flex items-center select-none transition-shadow z-10",
                !readOnly && "cursor-grab active:cursor-grabbing",
                isDragging && "z-50",
                className
            )}
            style={{
                left: left + dragOffset,
                width,
                top: topOffset,
                ...style
            }}
            title={title}
            onMouseDown={handleMouseDown}
            onMouseEnter={() => onHover?.(true)}
            onMouseLeave={() => onHover?.(false)}
        >
            {children}
        </div>
    );
}
