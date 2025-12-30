import prisma from "@/lib/db";
import { Panel } from "@prisma/client";

interface SplitResult {
    firstHalf: string;
    secondHalf: string;
    firstHalfUpdate: string;
    secondHalfUpdate: string;
}

// Priority 1: Sentence Endings (Strong Pause)
const MAJOR_PUNCTUATION_REGEX = /[。！？!?]/g;
// Priority 2: Clause Endings (Weak Pause)
const MINOR_PUNCTUATION_REGEX = /[，；,;]/g;

/**
 * Smartly splits long dialogue into two parts for panel continuation.
 * Handles punctuation priorities and speaker attribution preservation.
 */
export async function splitDialogueForContinuation(
    sourcePanel: Panel,
    newPanel: Panel
): Promise<void> {
    if (!sourcePanel.dialogue || sourcePanel.dialogue.length <= 30) {
        return;
    }

    const fullText = sourcePanel.dialogue;
    const midPoint = Math.floor(fullText.length / 2);

    let match;
    let bestSplitIndex = -1;
    let minDistance = Infinity;
    let splitType: 'major' | 'minor' = 'minor';

    // Reset regex state
    MAJOR_PUNCTUATION_REGEX.lastIndex = 0;
    MINOR_PUNCTUATION_REGEX.lastIndex = 0;

    // First pass: Check for major punctuation
    while ((match = MAJOR_PUNCTUATION_REGEX.exec(fullText)) !== null) {
        const distance = Math.abs(match.index - midPoint);
        if (distance < minDistance) {
            minDistance = distance;
            bestSplitIndex = match.index;
            splitType = 'major';
        }
    }

    // Second pass: If no good major split found, try minor
    if (minDistance > fullText.length * 0.3) {
        let minorMinDistance = Infinity;
        let minorBestSplitIndex = -1;

        while ((match = MINOR_PUNCTUATION_REGEX.exec(fullText)) !== null) {
            const distance = Math.abs(match.index - midPoint);
            if (distance < minorMinDistance) {
                minorMinDistance = distance;
                minorBestSplitIndex = match.index;
            }
        }

        if (minorBestSplitIndex !== -1 && minorMinDistance < minDistance) {
            bestSplitIndex = minorBestSplitIndex;
            splitType = 'minor';
        }
    }

    // If valid split point found
    if (bestSplitIndex > 5 && bestSplitIndex < fullText.length - 5) {
        let firstHalf = fullText.substring(0, bestSplitIndex + 1);
        let secondHalf = fullText.substring(bestSplitIndex + 1);

        // Check for speaker prefix (e.g. "Arthur: ")
        const speakerMatch = fullText.match(/^([^:：]+)[:：]/);
        const speakerPrefix = speakerMatch ? speakerMatch[0] : "";

        // TTS Optimization: Add ellipses
        if (splitType === 'minor') {
            const isChinese = /[，。！？]/.test(fullText);
            const isEnglish = /[.!?]/.test(fullText); // basic check, could be improved
            // Default to Chinese ellipsis if Chinese characters present, else ...
            const ellipsis = isChinese ? "……" : "...";

            firstHalf += ellipsis;

            if (speakerPrefix) {
                secondHalf = speakerPrefix + ellipsis + secondHalf;
            } else {
                secondHalf = ellipsis + secondHalf;
            }
        } else if (speakerPrefix) {
            // Major split: re-attach speaker prefix to second half
            secondHalf = speakerPrefix + secondHalf;
        }

        // Update database
        await prisma.panel.update({
            where: { id: sourcePanel.id },
            data: { dialogue: firstHalf }
        });

        await prisma.panel.update({
            where: { id: newPanel.id },
            data: { dialogue: secondHalf }
        });

        // Update local object reference if needed by caller (though caller usually re-fetches)
        newPanel.dialogue = secondHalf;
    }
}
