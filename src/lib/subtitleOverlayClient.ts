/**
 * Client-side subtitle overlay functions
 * These functions replicate the server-side textOverlay.ts logic but work in the browser
 */

import type { DialogueConfig, SFXConfig } from "./textOverlay";

type SubtitleType = "all" | "dialogue" | "sfx" | "none";

/**
 * Apply subtitle overlay to an image (client-side, browser environment)
 * @param imageUrl - URL of the base image
 * @param dialogue - Dialogue configuration (optional)
 * @param sfx - SFX configuration (optional)
 * @param subtitleType - Which subtitles to apply: 'all', 'dialogue', 'sfx', or 'none'
 * @returns Promise that resolves to a data URL of the processed image
 */
export async function applySubtitleOverlayClient(
    imageUrl: string,
    dialogue?: DialogueConfig,
    sfx?: SFXConfig,
    subtitleType: SubtitleType = "all"
): Promise<string> {
    // If none, return original image URL (shouldn't be called, but handle gracefully)
    if (subtitleType === "none") {
        return imageUrl;
    }

    try {
        // Load image
        const img = new Image();
        img.crossOrigin = "anonymous";
        
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Failed to load image"));
            img.src = imageUrl;
        });

        const width = img.width;
        const height = img.height;

        // Create canvas
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        
        if (!ctx) {
            throw new Error("Failed to get canvas context");
        }

        // Draw original image
        ctx.drawImage(img, 0, 0);

        // Determine which subtitles to apply based on subtitleType
        const shouldApplyDialogue = (subtitleType === "all" || subtitleType === "dialogue") && dialogue?.text;
        const shouldApplySFX = (subtitleType === "all" || subtitleType === "sfx") && sfx?.text;

        // Apply dialogue bubble if needed
        if (shouldApplyDialogue) {
            drawDialogueBubbleClient(ctx, width, height, dialogue!);
        }

        // Apply SFX if needed
        if (shouldApplySFX) {
            drawSFXClient(ctx, width, height, sfx!);
        }

        // Convert canvas to data URL
        return canvas.toDataURL("image/png");
    } catch (error) {
        console.error("Failed to apply subtitle overlay:", error);
        // Return original image URL on error
        return imageUrl;
    }
}

/**
 * Draw dialogue bubble (client-side version)
 */
function drawDialogueBubbleClient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: DialogueConfig
): void {
    const { text, position = "bottom_center", style = "speech_bubble" } = config;

    // Calculate bubble position
    const padding = 40;
    const maxWidth = width * 0.6;
    const fontSize = Math.max(24, Math.min(36, width / 25));
    const lineHeight = fontSize * 1.2;
    const bubblePadding = 20;

    ctx.font = `${fontSize}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Measure text and wrap if necessary
    const words = text.split(" ");
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const metrics = ctx.measureText(testLine);

        if (metrics.width > maxWidth && currentLine) {
            lines.push(currentLine);
            currentLine = word;
        } else {
            currentLine = testLine;
        }
    }
    if (currentLine) {
        lines.push(currentLine);
    }

    const textHeight = lines.length * lineHeight;
    const bubbleWidth = Math.min(
        maxWidth + bubblePadding * 2,
        Math.max(...lines.map((line) => ctx.measureText(line).width)) + bubblePadding * 2
    );
    const bubbleHeight = textHeight + bubblePadding * 2;

    // Calculate bubble position based on position parameter
    let bubbleX: number, bubbleY: number;

    switch (position) {
        case "bottom_center":
            bubbleX = width / 2;
            bubbleY = height - bubbleHeight / 2 - padding;
            break;
        case "top_center":
            bubbleX = width / 2;
            bubbleY = bubbleHeight / 2 + padding;
            break;
        case "top_left":
            bubbleX = bubbleWidth / 2 + padding;
            bubbleY = bubbleHeight / 2 + padding;
            break;
        case "top_right":
            bubbleX = width - bubbleWidth / 2 - padding;
            bubbleY = bubbleHeight / 2 + padding;
            break;
        case "bottom_left":
            bubbleX = bubbleWidth / 2 + padding;
            bubbleY = height - bubbleHeight / 2 - padding;
            break;
        case "bottom_right":
            bubbleX = width - bubbleWidth / 2 - padding;
            bubbleY = height - bubbleHeight / 2 - padding;
            break;
        case "center":
            bubbleX = width / 2;
            bubbleY = height / 2;
            break;
        default:
            bubbleX = width / 2;
            bubbleY = height - bubbleHeight / 2 - padding;
    }

    // Draw bubble background
    ctx.save();
    ctx.fillStyle = style === "thought_bubble" ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 255, 255, 0.95)";
    ctx.strokeStyle = "#333333";
    ctx.lineWidth = 3;

    // Draw rounded rectangle
    const radius = 15;
    ctx.beginPath();
    ctx.moveTo(bubbleX - bubbleWidth / 2 + radius, bubbleY - bubbleHeight / 2);
    ctx.lineTo(bubbleX + bubbleWidth / 2 - radius, bubbleY - bubbleHeight / 2);
    ctx.quadraticCurveTo(
        bubbleX + bubbleWidth / 2,
        bubbleY - bubbleHeight / 2,
        bubbleX + bubbleWidth / 2,
        bubbleY - bubbleHeight / 2 + radius
    );
    ctx.lineTo(bubbleX + bubbleWidth / 2, bubbleY + bubbleHeight / 2 - radius);
    ctx.quadraticCurveTo(
        bubbleX + bubbleWidth / 2,
        bubbleY + bubbleHeight / 2,
        bubbleX + bubbleWidth / 2 - radius,
        bubbleY + bubbleHeight / 2
    );

    // Draw tail for speech bubble (pointing down)
    if (style === "speech_bubble" && position.includes("bottom")) {
        const tailSize = 20;
        const tailX = bubbleX;
        const tailY = bubbleY + bubbleHeight / 2;
        ctx.lineTo(tailX - tailSize / 2, tailY);
        ctx.lineTo(tailX, tailY + tailSize);
        ctx.lineTo(tailX + tailSize / 2, tailY);
    }

    ctx.lineTo(bubbleX - bubbleWidth / 2 + radius, bubbleY + bubbleHeight / 2);
    ctx.quadraticCurveTo(
        bubbleX - bubbleWidth / 2,
        bubbleY + bubbleHeight / 2,
        bubbleX - bubbleWidth / 2,
        bubbleY + bubbleHeight / 2 - radius
    );
    ctx.lineTo(bubbleX - bubbleWidth / 2, bubbleY - bubbleHeight / 2 + radius);
    ctx.quadraticCurveTo(
        bubbleX - bubbleWidth / 2,
        bubbleY - bubbleHeight / 2,
        bubbleX - bubbleWidth / 2 + radius,
        bubbleY - bubbleHeight / 2
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw text
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const startY = bubbleY - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
        ctx.fillText(line, bubbleX, startY + index * lineHeight);
    });

    ctx.restore();
}

/**
 * Draw SFX (sound effect) text (client-side version)
 */
function drawSFXClient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: SFXConfig
): void {
    const { text, style, position } = config;

    // Calculate text position
    const fontSize = style === "bold_japanese" ? Math.max(48, width / 15) : Math.max(36, width / 20);
    const fontWeight = style === "subtle" ? "normal" : "bold";

    ctx.save();
    ctx.font = `${fontWeight} ${fontSize}px Arial, "Noto Sans JP", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Measure text
    const metrics = ctx.measureText(text);
    const textWidth = metrics.width;
    const textHeight = fontSize;

    // Calculate position based on position parameter
    let textX: number, textY: number;

    switch (position) {
        case "impact_center":
            textX = width / 2;
            textY = height / 2;
            break;
        case "top_right":
            textX = width - textWidth / 2 - 40;
            textY = textHeight / 2 + 40;
            break;
        case "top_left":
            textX = textWidth / 2 + 40;
            textY = textHeight / 2 + 40;
            break;
        case "bottom_left":
            textX = textWidth / 2 + 40;
            textY = height - textHeight / 2 - 40;
            break;
        case "bottom_right":
            textX = width - textWidth / 2 - 40;
            textY = height - textHeight / 2 - 40;
            break;
        default:
            // Try to parse as coordinates or use center
            textX = width / 2;
            textY = height / 2;
    }

    // Draw text with outline for better visibility
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = style === "subtle" ? 2 : 4;
    ctx.fillStyle = style === "subtle" ? "rgba(0, 0, 0, 0.7)" : "#000000";

    // Draw stroke (outline)
    ctx.strokeText(text, textX, textY);

    // Draw fill
    ctx.fillText(text, textX, textY);

    // Add rotation for impact_center to make it more dynamic
    if (position === "impact_center" && style !== "subtle") {
        ctx.save();
        ctx.translate(textX, textY);
        ctx.rotate(-0.1); // Slight rotation
        ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
        ctx.restore();
    }

    ctx.restore();
}

