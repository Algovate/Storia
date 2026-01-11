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
/**
 * Normalize text for robust matching by removing all whitespace and standardizing punctuation
 */
function normalizeForMatch(text: string): string {
    return text
        .replace(/\s+/g, '') // Remove all whitespace
        .replace(/[，,]/g, ',') // Standardize commas
        .replace(/[。.?？!！:：""'']/g, '') // Remove other punctuation for "skeletal" match
        .toLowerCase();
}

/**
 * Find a text range in a document by fuzzy matching a reference string
 */
export function findTextRange(fullText: string, reference: string): TextRange | null {
    if (!reference || !fullText) return null;

    let rawRange: TextRange | null = null;
    let matchStrategy = 'None';

    // Strategy 1: Exact match
    const exactIndex = fullText.indexOf(reference);
    if (exactIndex !== -1) {
        matchStrategy = 'Exact';
        rawRange = rangeFromOffset(fullText, exactIndex, reference.length);
    }

    // Strategy 2: Skeletal Match (Priority over fuzzy normalized)
    if (!rawRange) {
        const skeletalMatch = findSkeletalMatch(fullText, reference);
        if (skeletalMatch) {
            matchStrategy = 'Skeletal';
            rawRange = skeletalMatch;
        }
    }

    // Strategy 3: Normalized whitespace match
    if (!rawRange) {
        const normalizedRef = reference.replace(/\s+/g, " ").trim();
        const normalizedFull = fullText.replace(/\s+/g, " ").trim();
        const fuzzyIndex = normalizedFull.indexOf(normalizedRef);
        if (fuzzyIndex !== -1) {
            // Fallback to skeletal if normalized found (mapping back is hard otherwise)
            rawRange = findSkeletalMatch(fullText, reference);
            if (rawRange) matchStrategy = 'Normalized+Skeletal';
        }
    }

    // Strategy 4: Prefix match
    if (!rawRange) {
        const prefixLength = Math.min(20, reference.length);
        const prefix = reference.substring(0, prefixLength);
        const prefixIndex = fullText.indexOf(prefix);

        if (prefixIndex !== -1) {
            const startPos = prefixIndex;
            const expectedEndWindowStart = startPos + reference.length - 10;
            const expectedEndWindowEnd = startPos + reference.length + 30;
            const suffix = reference.substring(reference.length - 5);
            const suffixIndex = fullText.indexOf(suffix, expectedEndWindowStart);

            let endPos;
            if (suffixIndex !== -1 && suffixIndex < expectedEndWindowEnd) {
                endPos = suffixIndex + suffix.length;
            } else {
                endPos = Math.min(startPos + reference.length, fullText.length);
            }
            matchStrategy = 'Prefix';
            rawRange = rangeFromOffset(fullText, startPos, endPos - startPos);
        }
    }

    // Strategy 5: Anchor Match (Head & Tail)
    if (!rawRange) {
        const skeleton = normalizeForMatch(reference);
        if (skeleton.length > 20) {
            const headRange = findSkeletalMatch(fullText, reference.substring(0, 15));
            if (headRange) {
                const tailRef = reference.substring(reference.length - 15);
                const tailRange = findSkeletalMatch(fullText, tailRef);
                if (tailRange && (tailRange.startLine * 10000 + tailRange.startChar) > (headRange.startLine * 10000 + headRange.startChar)) {
                    matchStrategy = 'Head/Tail';
                    rawRange = {
                        startLine: headRange.startLine,
                        startChar: headRange.startChar,
                        endLine: tailRange.endLine,
                        endChar: tailRange.endChar
                    };
                }
            }
        }
    }

    if (rawRange) {
        console.log(`[findTextRange] Strategy: ${matchStrategy}`);
        return extendRangeToSentenceEnd(fullText, rawRange);
    }

    console.warn('[findTextRange] No match found for reference:', reference.substring(0, 30) + '...');
    return null;
}

/**
 * Smartly extend the range to the nearest sentence punctuation if it ends prematurely.
 * This fixes cases where the AI reference snippet is slightly shorter than the actual sentence.
 */
function extendRangeToSentenceEnd(fullText: string, range: TextRange): TextRange {
    const endOffset = getCharacterOffset(fullText, range.endLine, range.endChar);

    // Look ahead up to 15 characters for a proper sentence terminator
    const lookAheadWindow = fullText.substring(endOffset, endOffset + 15);
    const separators = ['，', '、', ',', ' ']; // Soft separators that shouldn't end a highlight
    const terminators = ['。', '！', '？', '!', '?', '\n'];

    // Check key conditions:
    // 1. We ended on a comma/separator? -> Must extend
    // 2. We are very close to a terminator? -> Snap to it

    // If the *current* highlight ends exactly BEFORE a terminator, we want to include it.
    // e.g. "Text" [cursor] "。" -> We should include "。"

    let extendBy = 0;

    // Scan ahead
    for (let i = 0; i < lookAheadWindow.length; i++) {
        const char = lookAheadWindow[i];

        // If found terminator, extend up to and including it, then STOP.
        if (terminators.includes(char)) {
            extendBy = i + 1; // Include the terminator
            break;
        }

        // If we hit a non-separator, non-terminator, check if we should keep going.
        // If we started on a comma, we definitely keep going until terminator or end of window.
        if (separators.includes(char)) {
            continue;
        }

        // If we hit random text char, and we haven't found a terminator yet...
        // If we weren't forced to extend (e.g. by starting on a comma), maybe we just stop?
        // But the user issue is "missing text".
        // Let's be aggressive: If we find a terminator within 10 chars, snap to it.
        // If the window runs out without terminator, don't extend randomly.
    }

    if (extendBy > 0) {
        console.log(`[findTextRange] Auto-extending highlight by ${extendBy} chars to capture punctuation.`);
        return rangeFromOffset(fullText, getCharacterOffset(fullText, range.startLine, range.startChar), (endOffset - getCharacterOffset(fullText, range.startLine, range.startChar)) + extendBy);
    }

    return range;
}

/**
 * Helper: Find range by matching only valid characters (ignoring whitespace/punctuation)
 * This is very robust for Chinese text where AI might hallucinate or drop particles/punctuation.
 */
function findSkeletalMatch(fullText: string, reference: string): TextRange | null {
    // 1. Create a "skeleton" of the reference (remove all non-content chars)
    const skeleton = normalizeForMatch(reference);
    if (skeleton.length < 5) return null; // Too short to be unique

    // 2. Scan fullText to find this sequence of characters, skipping interruptions
    // This is O(N*M) roughly, but M is small.
    // Optimization: Find first char, then check subsequent.

    let textCursor = 0;
    let skeletonCursor = 0;
    let startOffset = -1;

    for (let i = 0; i < fullText.length; i++) {
        const char = fullText[i];
        const normChar = normalizeForMatch(char); // Returns empty string for ignored chars

        if (normChar === '') continue; // Skip punctuation in source text

        if (normChar === skeleton[skeletonCursor]) {
            if (skeletonCursor === 0) startOffset = i; // Mark start of potential match
            skeletonCursor++;
            if (skeletonCursor === skeleton.length) {
                // Formatting Note: i is index of last matched char. Length is i - startOffset + 1
                return rangeFromOffset(fullText, startOffset, i - startOffset + 1);
            }
        } else {
            // Mismatch. Reset.
            // But we might have started matching partially inside another sequence?
            // A simple greedy approach might fail if pattern is "AAB" and text is "AAAB".
            // But for distinct sentences this is usually fine.
            // For robustness, if we partially matched, we should backtrack. 
            // Implementation complexity tradeoff: Simple reset is usually okay for long snippets.
            if (skeletonCursor > 0) {
                // Backtrack is hard without storing state. 
                // Let's just simply continue searching for the *start* char again from current position?
                // Or better: just reset cursor. 
                skeletonCursor = 0;
                startOffset = -1;
                // Re-check current char against start of skeleton?
                if (normChar === skeleton[0]) {
                    startOffset = i;
                    skeletonCursor = 1;
                }
            }
        }
    }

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
