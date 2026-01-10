/**
 * Utilities for managing text highlighting based on beat source ranges
 */

import type { TextRange } from "@/types/script";

/**
 * Calculate the character offset for a given line and character position
 */
export function getCharacterOffset(text: string, line: number, char: number): number {
    const lines = text.split("\n");
    let offset = 0;

    for (let i = 0; i < Math.min(line, lines.length); i++) {
        offset += lines[i].length + 1; // +1 for newline
    }

    return offset + Math.min(char, lines[line]?.length || 0);
}

/**
 * Find a text range in a document by fuzzy matching a reference string
 */
export function findTextRange(fullText: string, reference: string): TextRange | null {
    if (!reference || !fullText) return null;

    // Strategy 1: Exact match
    const exactIndex = fullText.indexOf(reference);
    if (exactIndex !== -1) {
        console.log('[findTextRange] Exact match found');
        return rangeFromOffset(fullText, exactIndex, reference.length);
    }

    // Strategy 2: Normalized whitespace match
    const normalizedRef = reference.replace(/\s+/g, " ").trim();
    const normalizedFull = fullText.replace(/\s+/g, " ").trim();
    const fuzzyIndex = normalizedFull.indexOf(normalizedRef);

    if (fuzzyIndex !== -1) {
        console.log('[findTextRange] Normalized match found');
        return rangeFromNormalizedOffset(fullText, fuzzyIndex, normalizedRef.length);
    }

    // Strategy 3: Prefix match (first 50 chars)
    const prefixLength = Math.min(50, reference.length);
    const prefix = reference.substring(0, prefixLength);
    const prefixIndex = fullText.indexOf(prefix);

    if (prefixIndex !== -1) {
        // Found prefix, try to extend to a natural boundary
        const startPos = prefixIndex;
        let endPos = Math.min(prefixIndex + reference.length + 100, fullText.length);

        // Find natural breakpoints
        const breakpoints = ['\n\n', '。\n', '。', '！', '？', '\n'];
        for (const bp of breakpoints) {
            const bpIndex = fullText.indexOf(bp, prefixIndex + prefixLength);
            if (bpIndex !== -1 && bpIndex < endPos) {
                endPos = bpIndex + bp.length;
                break;
            }
        }

        console.log('[findTextRange] Prefix match found, length:', endPos - startPos);
        return rangeFromOffset(fullText, startPos, endPos - startPos);
    }

    // Strategy 4: First sentence match
    const sentences = reference.split(/[。！？]/);
    const firstSentence = sentences[0]?.trim();

    if (firstSentence && firstSentence.length > 15) {
        const sentenceIndex = fullText.indexOf(firstSentence);
        if (sentenceIndex !== -1) {
            // Extend to paragraph or sentence end
            let endPos = sentenceIndex + firstSentence.length;
            const nextSentenceEnd = fullText.substring(endPos).search(/[。！？]/);
            if (nextSentenceEnd !== -1) {
                endPos += nextSentenceEnd + 1;
            }
            console.log('[findTextRange] First sentence match found');
            return rangeFromOffset(fullText, sentenceIndex, endPos - sentenceIndex);
        }
    }

    console.warn('[findTextRange] No match found for reference:', reference.substring(0, 50) + '...');
    return null;
}

/**
 * Convert character offset to line/char position
 */
function rangeFromOffset(text: string, startOffset: number, length: number): TextRange {
    const lines = text.split("\n");
    let currentOffset = 0;
    let startLine = 0;
    let startChar = 0;
    let endLine = 0;
    let endChar = 0;

    // Find start position
    for (let i = 0; i < lines.length; i++) {
        const lineLength = lines[i].length + 1; // +1 for newline
        if (currentOffset + lineLength > startOffset) {
            startLine = i;
            startChar = startOffset - currentOffset;
            break;
        }
        currentOffset += lineLength;
    }

    // Find end position
    const endOffset = startOffset + length;
    currentOffset = 0;
    for (let i = 0; i < lines.length; i++) {
        const lineLength = lines[i].length + 1;
        if (currentOffset + lineLength >= endOffset) {
            endLine = i;
            endChar = endOffset - currentOffset;
            break;
        }
        currentOffset += lineLength;
    }

    return { startLine, startChar, endLine, endChar };
}

/**
 * Map from normalized text offset to original text range
 */
function rangeFromNormalizedOffset(text: string, normalizedOffset: number, normalizedLength: number): TextRange {
    // This is a simplified version - in production you'd want more robust mapping
    // For now, just estimate based on the normalized position ratio
    const ratio = normalizedOffset / text.replace(/\s+/g, " ").length;
    const estimatedStart = Math.floor(text.length * ratio);

    return rangeFromOffset(text, estimatedStart, normalizedLength);
}

/**
 * Check if two ranges overlap
 */
export function rangesOverlap(range1: TextRange, range2: TextRange): boolean {
    const start1 = range1.startLine * 10000 + range1.startChar;
    const end1 = range1.endLine * 10000 + range1.endChar;
    const start2 = range2.startLine * 10000 + range2.startChar;
    const end2 = range2.endLine * 10000 + range2.endChar;

    return start1 <= end2 && start2 <= end1;
}

/**
 * Get the text content within a range
 */
export function getTextInRange(text: string, range: TextRange): string {
    const lines = text.split("\n");

    if (range.startLine === range.endLine) {
        // Single line
        return lines[range.startLine]?.substring(range.startChar, range.endChar) || "";
    } else {
        // Multiple lines
        const firstLine = lines[range.startLine]?.substring(range.startChar) || "";
        const middleLines = lines.slice(range.startLine + 1, range.endLine).join("\n");
        const lastLine = lines[range.endLine]?.substring(0, range.endChar) || "";

        return [firstLine, middleLines, lastLine].filter(Boolean).join("\n");
    }
}

/**
 * Highlight ranges in text by wrapping with markers
 */
export function highlightTextRanges(
    text: string,
    ranges: Array<{ range: TextRange; id: string; className?: string }>
): string {
    if (!ranges.length) return text;

    // Convert ranges to character offsets for easier manipulation
    const markers: Array<{ offset: number; isStart: boolean; id: string; className?: string }> = [];

    ranges.forEach(({ range, id, className }) => {
        const startOffset = getCharacterOffset(text, range.startLine, range.startChar);
        const endOffset = getCharacterOffset(text, range.endLine, range.endChar);

        markers.push({ offset: startOffset, isStart: true, id, className });
        markers.push({ offset: endOffset, isStart: false, id, className });
    });

    // Sort by offset (end markers before start markers at same position)
    markers.sort((a, b) => {
        if (a.offset !== b.offset) return a.offset - b.offset;
        return a.isStart ? 1 : -1;
    });

    // Build highlighted text
    let result = "";
    let lastOffset = 0;

    markers.forEach(({ offset, isStart, id, className }) => {
        result += text.substring(lastOffset, offset);
        if (isStart) {
            result += `<mark data-beat-id="${id}" class="${className || 'beat-highlight'}">`;
        } else {
            result += `</mark>`;
        }
        lastOffset = offset;
    });

    result += text.substring(lastOffset);

    return result;
}
