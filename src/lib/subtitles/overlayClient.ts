/**
 * Client-side subtitle overlay functions
 * Uses shared textDrawing.ts configuration for consistent rendering
 */

import type { DialogueConfig, SFXConfig } from "./textDrawing";
import {
    TEXT_CONFIG,
    calculateFontSize,
    calculateSFXFontSize,
    calculateBubblePosition,
    calculateSFXPosition,
    wrapText,
    calculateBubbleDimensions,
    getBubbleColors,
    getSFXColors,
} from "./textDrawing";
import type { SubtitleType } from "@/types/subtitleTypes";

/**
 * Apply subtitle overlay to an image (client-side, browser environment)
 */
export async function applySubtitleOverlayClient(
    imageUrl: string,
    dialogue?: DialogueConfig,
    sfx?: SFXConfig,
    subtitleType: SubtitleType = "all"
): Promise<string> {
    if (subtitleType === "none") {
        return imageUrl;
    }

    try {
        const img = new Image();
        img.crossOrigin = "anonymous";

        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Failed to load image"));
            img.src = imageUrl;
        });

        const { width, height } = img;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
            throw new Error("Failed to get canvas context");
        }

        ctx.drawImage(img, 0, 0);

        const shouldApplyDialogue = (subtitleType === "all" || subtitleType === "dialogue") && dialogue?.text;
        const shouldApplySFX = (subtitleType === "all" || subtitleType === "sfx") && sfx?.text;

        if (shouldApplyDialogue) {
            drawDialogueBubbleClient(ctx, width, height, dialogue!);
        }

        if (shouldApplySFX) {
            drawSFXClient(ctx, width, height, sfx!);
        }

        return canvas.toDataURL("image/png");
    } catch (error) {
        console.error("Failed to apply subtitle overlay:", error);
        return imageUrl;
    }
}

/**
 * Draw dialogue bubble (client-side)
 */
function drawDialogueBubbleClient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: DialogueConfig
): void {
    const { text, position = "bottom_center", style = "speech_bubble" } = config;

    const fontSize = calculateFontSize(width);
    const lineHeight = fontSize * TEXT_CONFIG.lineHeight;
    const maxWidth = width * TEXT_CONFIG.maxWidthRatio;

    ctx.font = `${fontSize}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const lines = wrapText(text, maxWidth, (t) => ctx.measureText(t).width);
    const { width: bubbleWidth, height: bubbleHeight } = calculateBubbleDimensions(
        lines, lineHeight, maxWidth, (t) => ctx.measureText(t).width
    );

    const { x: bubbleX, y: bubbleY } = calculateBubblePosition(
        width, height, bubbleWidth, bubbleHeight, position
    );

    const colors = getBubbleColors(style);

    ctx.save();
    ctx.fillStyle = colors.background;
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = TEXT_CONFIG.strokeWidth.bubble;

    drawBubblePath(ctx, bubbleX, bubbleY, bubbleWidth, bubbleHeight, style, position);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = colors.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const startY = bubbleY - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
        ctx.fillText(line, bubbleX, startY + index * lineHeight);
    });

    ctx.restore();
}

/**
 * Draw bubble path with rounded corners and optional tail
 */
function drawBubblePath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    style: string,
    position: string
): void {
    const { bubbleRadius: radius, tailSize } = TEXT_CONFIG;
    const halfW = width / 2;
    const halfH = height / 2;

    ctx.beginPath();
    ctx.moveTo(x - halfW + radius, y - halfH);
    ctx.lineTo(x + halfW - radius, y - halfH);
    ctx.quadraticCurveTo(x + halfW, y - halfH, x + halfW, y - halfH + radius);
    ctx.lineTo(x + halfW, y + halfH - radius);
    ctx.quadraticCurveTo(x + halfW, y + halfH, x + halfW - radius, y + halfH);

    if (style === "speech_bubble" && position.includes("bottom")) {
        ctx.lineTo(x - tailSize / 2, y + halfH);
        ctx.lineTo(x, y + halfH + tailSize);
        ctx.lineTo(x + tailSize / 2, y + halfH);
    }

    ctx.lineTo(x - halfW + radius, y + halfH);
    ctx.quadraticCurveTo(x - halfW, y + halfH, x - halfW, y + halfH - radius);
    ctx.lineTo(x - halfW, y - halfH + radius);
    ctx.quadraticCurveTo(x - halfW, y - halfH, x - halfW + radius, y - halfH);
    ctx.closePath();
}

/**
 * Draw SFX (sound effect) text (client-side)
 */
function drawSFXClient(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    config: SFXConfig
): void {
    const { text, style, position } = config;

    const fontSize = calculateSFXFontSize(width, style);
    const fontWeight = style === "subtle" ? "normal" : "bold";

    ctx.save();
    ctx.font = `${fontWeight} ${fontSize}px Arial, "Noto Sans JP", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const metrics = ctx.measureText(text);
    const { x: textX, y: textY } = calculateSFXPosition(
        width, height, metrics.width, fontSize, position
    );

    const colors = getSFXColors(style);
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = colors.strokeWidth;
    ctx.fillStyle = colors.fill;

    ctx.strokeText(text, textX, textY);
    ctx.fillText(text, textX, textY);

    if (position === "impact_center" && style !== "subtle") {
        ctx.save();
        ctx.translate(textX, textY);
        ctx.rotate(-0.1);
        ctx.strokeText(text, 0, 0);
        ctx.fillText(text, 0, 0);
        ctx.restore();
    }

    ctx.restore();
}
