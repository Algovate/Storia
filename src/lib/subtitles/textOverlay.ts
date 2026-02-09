import {
  type DialogueConfig,
  type SFXConfig,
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

// Re-export types for backward compatibility
export type { DialogueConfig, SFXConfig } from "./textDrawing";

// Use a lightweight runtime type to avoid importing canvas at module load time.
type CanvasContext = any;

/**
 * Apply text overlay (dialogue bubbles and SFX) to an image
 * This is a post-processing step that adds text elements on top of the generated image
 */
export async function applyTextOverlay(
  imageData: string,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): Promise<string> {
  if (!dialogue && !sfx) {
    return imageData;
  }

  try {
    const { createCanvas, loadImage } = await import("canvas");
    const imageBuffer = Buffer.from(imageData, "base64");
    const img = await loadImage(imageBuffer);
    const { width, height } = img;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(img, 0, 0);

    if (dialogue?.text) {
      drawDialogueBubble(ctx, width, height, dialogue);
    }

    if (sfx?.text) {
      drawSFX(ctx, width, height, sfx);
    }

    const resultBuffer = canvas.toBuffer("image/png");
    return resultBuffer.toString("base64");
  } catch (error) {
    console.error("Failed to apply text overlay:", error);
    return imageData;
  }
}

/**
 * Draw dialogue bubble
 */
function drawDialogueBubble(
  ctx: CanvasContext,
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

  // Wrap text
  const lines = wrapText(text, maxWidth, (t) => ctx.measureText(t).width);

  // Calculate dimensions
  const { width: bubbleWidth, height: bubbleHeight } = calculateBubbleDimensions(
    lines,
    lineHeight,
    maxWidth,
    (t) => ctx.measureText(t).width
  );

  // Calculate position
  const { x: bubbleX, y: bubbleY } = calculateBubblePosition(
    width,
    height,
    bubbleWidth,
    bubbleHeight,
    position
  );

  // Get colors
  const colors = getBubbleColors(style);

  // Draw bubble
  ctx.save();
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = TEXT_CONFIG.strokeWidth.bubble;

  drawBubblePath(ctx, bubbleX, bubbleY, bubbleWidth, bubbleHeight, style, position);
  ctx.fill();
  ctx.stroke();

  // Draw text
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
  ctx: CanvasContext,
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

  // Draw tail for speech bubble pointing down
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
 * Draw SFX (sound effect) text
 */
function drawSFX(
  ctx: CanvasContext,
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
    width,
    height,
    metrics.width,
    fontSize,
    position
  );

  const colors = getSFXColors(style);
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = colors.strokeWidth;
  ctx.fillStyle = colors.fill;

  ctx.strokeText(text, textX, textY);
  ctx.fillText(text, textX, textY);

  // Add rotation for impact_center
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
