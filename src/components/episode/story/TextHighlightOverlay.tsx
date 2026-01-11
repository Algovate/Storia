import React, { useEffect, useRef } from "react";
import type { EnhancedScriptBeat } from "@/types/script";
import { cn } from "@/lib/utils";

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
 * Uses a "Mirror Text" approach: renders invisible text with matching styles to the textarea,
 * but adds visible background colors to the highlighted segments.
 */
export function TextHighlightOverlay({
    textContent,
    selectedBeat,
    textareaRef,
    onTextClick,
    beats,
    className = "",
}: TextHighlightOverlayProps) {
    const highlightRef = useRef<HTMLSpanElement>(null);

    // Auto-scroll to highlighted text when beat is selected
    useEffect(() => {
        if (selectedBeat?.sourceRange && highlightRef.current && textareaRef.current) {
            // We use the highlight element itself to determine position
            const container = textareaRef.current;
            const highlightEl = highlightRef.current;

            // This is relative to the parent, which scrolls with the textarea content
            // However, if the Overlay is "absolute inset-0" inside a scrolling container, 
            // the overlay grows.

            // To scroll the viewport to the element:
            // Since the overlay and textarea are likely in a shared scrolling wrapper,
            // we can just scroll the highlighted span into view.

            highlightEl.scrollIntoView({
                behavior: "smooth",
                block: "center",
                inline: "nearest"
            });
        }
    }, [selectedBeat, textareaRef]);

    if (!selectedBeat || !selectedBeat.sourceRange) {
        return null;
    }

    const { startLine, startChar, endLine, endChar } = selectedBeat.sourceRange;

    // Split text into three parts: Before, Highlight, After
    // Note: We need to be careful with line splitting to match exactly.
    // The safest way is to split by lines first as per the range.

    // However, a simpler way for exact wrapping match is treating the whole text as a string
    // and splitting by character index.
    // We already have a helper `getCharacterOffset` in logic, but let's just do it simply here.

    const lines = textContent.split("\n");
    let startOffset = 0;
    let endOffset = 0;
    let currentOffset = 0;

    // Calculate character offsets
    for (let i = 0; i < lines.length; i++) {
        // Line length + newline
        const lineLen = lines[i].length + 1; // +1 for \n (except maybe last line? split preserves count)
        // Actually split returns parts, so we adding \n back virtually

        if (i < startLine) {
            startOffset += lineLen;
        } else if (i === startLine) {
            startOffset += startChar;
        }

        if (i < endLine) {
            endOffset += lineLen;
        } else if (i === endLine) {
            endOffset += endChar;
        }
    }

    // Adjust for the fact that split consumes separators
    // If we reconstruct, we join with \n.
    // So the offsets calculated above are correct for a string joined by \n.

    const fullText = textContent; // assuming textContent uses \n

    // Safety checks
    if (startOffset > fullText.length) startOffset = fullText.length;
    if (endOffset > fullText.length) endOffset = fullText.length;

    const textBefore = fullText.substring(0, startOffset);
    const textHighlight = fullText.substring(startOffset, endOffset);
    const textAfter = fullText.substring(endOffset);

    return (
        <div
            className={cn(
                // Position explicitly to match the Textarea's content box
                // Parent has px-12 (3rem) py-8 (2rem)
                // So we set top/bottom to 8 (2rem) and left/right to 12 (3rem)
                "absolute top-8 left-12 right-12 bottom-8",
                "pointer-events-none",
                // Essential layout styles to match Textarea exactly:
                "whitespace-pre-wrap break-words",
                "story-editor-text", // Match specific editor typography
                "p-0 border-0", // NO PADDING here, as we positioned the box inside the padding
                "text-transparent", // Hide the text, show only highlights
                className
            )}
            style={{
                // Ensure specific typography matches if Tailwind classes miss something
                lineHeight: "inherit",
                fontFamily: "inherit",
                fontSize: "inherit",
            }}
            aria-hidden="true"
        >
            {/* 1. Text Before */}
            <span>{textBefore}</span>

            {/* 2. Highlighted Text */}
            <span
                ref={highlightRef}
                className="bg-yellow-400/30 border-b-2 border-yellow-500/50 pointer-events-auto cursor-pointer rounded-sm"
                onClick={() => onTextClick?.(selectedBeat.id)}
                title={selectedBeat.title}
            >
                {textHighlight}
            </span>

            {/* 3. Text After */}
            <span>{textAfter}</span>
        </div>
    );
}

