/**
 * Utility functions for panel splitting operations
 */

/**
 * Suggests how to split a panel action into two parts
 * @param action The original panel action text
 * @returns An object with suggested first and second panel actions
 */
export function suggestPanelSplit(action: string): {
    firstPanelAction: string;
    secondPanelAction: string;
} {
    const words = action.split(/\s+/);
    const wordSplitPoint = Math.floor(words.length / 2);

    if (words.length > 1) {
        return {
            firstPanelAction: words.slice(0, wordSplitPoint).join(" "),
            secondPanelAction: words.slice(wordSplitPoint).join(" "),
        };
    }

    // If single word or very short, just duplicate and let user edit
    return {
        firstPanelAction: action,
        secondPanelAction: action,
    };
}
