import React, { useMemo, useEffect } from "react";
import type { EnhancedScriptBeat } from "@/types/script";

interface TextHighlightOverlayProps {
    textContent: string;
    selectedBeat: EnhancedScriptBeat | null;
    textareaRef: React.RefObject<HTMLTextAreaElement | null>;
    onTextClick?: (beatId: string) => void;
    beats: EnhancedScriptBeat[];
    className?: string;
}

/**
 * Overlay component that highlights text segments corresponding to selected beats
 * Renders on top of the textarea with pointer-events-none except for clickable highlights
 */
export function TextHighlightOverlay({
    textContent,
    selectedBeat,
    textareaRef,
    onTextClick,
    beats,
    className = "",
}: TextHighlightOverlayProps) {
    // Calculate highlight regions based on sourceRange
    const highlights = useMemo(() => {
        if (!selectedBeat?.sourceRange) {
            if (selectedBeat) {
                console.warn('[TextHighlight] Beat selected but no sourceRange:', selectedBeat.title);
            }
            return [];
        }

        const { startLine, startChar, endLine, endChar } = selectedBeat.sourceRange;
        const lines = textContent.split("\n");

        // Calculate pixel positions (approximate)
        const lineHeight = 24; // Should match textarea line-height
        const charWidth = 8.5; // Average character width in monospace

        const regions: Array<{
            top: number;
            left: number;
            width: number;
            height: number;
            beatId: string;
        }> = [];

        if (startLine === endLine) {
            // Single line highlight
            regions.push({
                top: (startLine - 1) * lineHeight,
                left: startChar * charWidth,
                width: (endChar - startChar) * charWidth,
                height: lineHeight,
                beatId: selectedBeat.id,
            });
        } else {
            // Multi-line highlight
            // First line
            const firstLineLength = lines[startLine - 1]?.length || 0;
            regions.push({
                top: (startLine - 1) * lineHeight,
                left: startChar * charWidth,
                width: (firstLineLength - startChar) * charWidth,
                height: lineHeight,
                beatId: selectedBeat.id,
            });

            // Middle lines
            for (let i = startLine; i < endLine - 1; i++) {
                const lineLength = lines[i]?.length || 0;
                regions.push({
                    top: i * lineHeight,
                    left: 0,
                    width: lineLength * charWidth,
                    height: lineHeight,
                    beatId: selectedBeat.id,
                });
            }

            // Last line
            regions.push({
                top: (endLine - 1) * lineHeight,
                left: 0,
                width: endChar * charWidth,
                height: lineHeight,
                beatId: selectedBeat.id,
            });
        }

        console.log('[TextHighlight] Calculated', regions.length, 'regions for beat:', selectedBeat.title);
        return regions;
    }, [selectedBeat, textContent]);

    // Auto-scroll to highlighted text when beat is selected
    useEffect(() => {
        if (selectedBeat?.sourceRange && textareaRef.current && highlights.length > 0) {
            console.log('[TextHighlight] Auto-scrolling to beat:', selectedBeat.title);
            const firstHighlight = highlights[0];
            const container = textareaRef.current;

            // Calculate scroll position to center the highlight
            const scrollTop = Math.max(0, firstHighlight.top - container.clientHeight / 3);

            container.scrollTo({
                top: scrollTop,
                behavior: "smooth",
            });
        }
    }, [selectedBeat, highlights, textareaRef]);

    if (!selectedBeat || highlights.length === 0) {
        return null;
    }

    console.log('[TextHighlight] Rendering', highlights.length, 'highlight(s) for:', selectedBeat.title);

    return (
        <div
            className={`absolute inset-0 pointer-events-none overflow-hidden ${className}`}
            style={{
                padding: "8px",
                zIndex: 5,
            }}
        >
            {highlights.map((region, index) => (
                <div
                    key={`${region.beatId}-${index}`}
                    className="absolute bg-yellow-400/20 border-l-2 border-yellow-500/50 pointer-events-auto cursor-pointer transition-all duration-300 hover:bg-yellow-400/30"
                    style={{
                        top: `${region.top}px`,
                        left: `${region.left}px`,
                        width: `${region.width}px`,
                        height: `${region.height}px`,
                    }}
                    onClick={() => onTextClick?.(region.beatId)}
                    title="点击跳转到对应 Beat"
                />
            ))}
        </div>
    );
}
