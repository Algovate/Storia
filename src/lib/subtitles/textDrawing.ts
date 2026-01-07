/**
 * Shared text drawing configuration and utilities
 * Used by textOverlay.ts, subtitleLayerGenerator.ts, and subtitleOverlayClient.ts
 */

// ============================================================================
// Types
// ============================================================================

export interface DialogueConfig {
    text: string;
    position?: DialoguePosition;
    style?: DialogueStyle;
}

export interface SFXConfig {
    text: string;
    style: SFXStyle;
    position: SFXPosition | string;
}

export type DialoguePosition =
    | "bottom_center"
    | "top_left"
    | "top_right"
    | "top_center"
    | "bottom_left"
    | "bottom_right"
    | "center";

export type DialogueStyle = "speech_bubble" | "thought_bubble";

export type SFXStyle = "bold_japanese" | "bold_english" | "subtle";

export type SFXPosition =
    | "impact_center"
    | "top_right"
    | "bottom_left"
    | "top_left"
    | "bottom_right";

// ============================================================================
// Configuration Constants
// ============================================================================

export const TEXT_CONFIG = {
    padding: 40,
    maxWidthRatio: 0.6,
    bubblePadding: 20,
    bubbleRadius: 15,
    tailSize: 20,

    fontSize: {
        min: 24,
        max: 36,
        scaleFactor: 25,
    },

    sfx: {
        boldJapaneseSizeFactor: 15,
        defaultSizeFactor: 20,
        minBoldSize: 48,
        minDefaultSize: 36,
    },

    colors: {
        white: "#ffffff",
        black: "#000000",
        bubbleBackground: "rgba(255, 255, 255, 0.95)",
        thoughtBackground: "rgba(255, 255, 255, 0.9)",
        bubbleStroke: "#333333",
        subtleFill: "rgba(0, 0, 0, 0.7)",
    },

    lineHeight: 1.2,
    strokeWidth: {
        bubble: 3,
        sfxBold: 4,
        sfxSubtle: 2,
    },
} as const;

// ============================================================================
// Calculation Utilities
// ============================================================================

export function calculateFontSize(width: number): number {
    const { min, max, scaleFactor } = TEXT_CONFIG.fontSize;
    return Math.max(min, Math.min(max, width / scaleFactor));
}

export function calculateSFXFontSize(width: number, style: SFXStyle): number {
    const { sfx } = TEXT_CONFIG;
    if (style === "bold_japanese") {
        return Math.max(sfx.minBoldSize, width / sfx.boldJapaneseSizeFactor);
    }
    return Math.max(sfx.minDefaultSize, width / sfx.defaultSizeFactor);
}

export interface BubblePosition {
    x: number;
    y: number;
}

export function calculateBubblePosition(
    width: number,
    height: number,
    bubbleWidth: number,
    bubbleHeight: number,
    position: DialoguePosition
): BubblePosition {
    const { padding } = TEXT_CONFIG;

    switch (position) {
        case "bottom_center":
            return { x: width / 2, y: height - bubbleHeight / 2 - padding };
        case "top_center":
            return { x: width / 2, y: bubbleHeight / 2 + padding };
        case "top_left":
            return { x: bubbleWidth / 2 + padding, y: bubbleHeight / 2 + padding };
        case "top_right":
            return { x: width - bubbleWidth / 2 - padding, y: bubbleHeight / 2 + padding };
        case "bottom_left":
            return { x: bubbleWidth / 2 + padding, y: height - bubbleHeight / 2 - padding };
        case "bottom_right":
            return { x: width - bubbleWidth / 2 - padding, y: height - bubbleHeight / 2 - padding };
        case "center":
            return { x: width / 2, y: height / 2 };
        default:
            return { x: width / 2, y: height - bubbleHeight / 2 - padding };
    }
}

export function calculateSFXPosition(
    width: number,
    height: number,
    textWidth: number,
    textHeight: number,
    position: SFXPosition | string
): BubblePosition {
    const margin = 40;

    switch (position) {
        case "impact_center":
            return { x: width / 2, y: height / 2 };
        case "top_right":
            return { x: width - textWidth / 2 - margin, y: textHeight / 2 + margin };
        case "top_left":
            return { x: textWidth / 2 + margin, y: textHeight / 2 + margin };
        case "bottom_left":
            return { x: textWidth / 2 + margin, y: height - textHeight / 2 - margin };
        case "bottom_right":
            return { x: width - textWidth / 2 - margin, y: height - textHeight / 2 - margin };
        default:
            return { x: width / 2, y: height / 2 };
    }
}

/**
 * Wrap text to fit within maxWidth
 * Works with any measureText function (server or client canvas)
 */
export function wrapText(
    text: string,
    maxWidth: number,
    measureFn: (text: string) => number
): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const testWidth = measureFn(testLine);

        if (testWidth > maxWidth && currentLine) {
            lines.push(currentLine);
            currentLine = word;
        } else {
            currentLine = testLine;
        }
    }

    if (currentLine) {
        lines.push(currentLine);
    }

    return lines;
}

/**
 * Calculate bubble dimensions based on text content
 */
export function calculateBubbleDimensions(
    lines: string[],
    lineHeight: number,
    maxWidth: number,
    measureFn: (text: string) => number
): { width: number; height: number } {
    const { bubblePadding } = TEXT_CONFIG;
    const textHeight = lines.length * lineHeight;
    const maxLineWidth = Math.max(...lines.map(measureFn));

    return {
        width: Math.min(maxWidth + bubblePadding * 2, maxLineWidth + bubblePadding * 2),
        height: textHeight + bubblePadding * 2,
    };
}

/**
 * Get colors for dialogue bubble based on style
 */
export function getBubbleColors(style: DialogueStyle): {
    background: string;
    stroke: string;
    text: string;
} {
    const { colors } = TEXT_CONFIG;
    return {
        background: style === "thought_bubble" ? colors.thoughtBackground : colors.bubbleBackground,
        stroke: colors.bubbleStroke,
        text: colors.black,
    };
}

/**
 * Get colors for SFX based on style
 */
export function getSFXColors(style: SFXStyle): {
    stroke: string;
    fill: string;
    strokeWidth: number;
} {
    const { colors, strokeWidth } = TEXT_CONFIG;
    return {
        stroke: colors.white,
        fill: style === "subtle" ? colors.subtleFill : colors.black,
        strokeWidth: style === "subtle" ? strokeWidth.sfxSubtle : strokeWidth.sfxBold,
    };
}
