import { createCanvas, loadImage } from "canvas";
import type { DialogueConfig, SFXConfig } from "./textOverlay";

// Type alias for canvas context
type CanvasContext = ReturnType<ReturnType<typeof createCanvas>["getContext"]>;

export interface SubtitleLayerData {
  dialogue?: {
    text: string;
    position: string;
    style: string;
    bounds: { x: number; y: number; width: number; height: number };
  };
  sfx?: Array<{
    text: string;
    style: string;
    position: string;
    bounds: { x: number; y: number; width: number; height: number };
  }>;
}

/**
 * Generate subtitle layer as PNG with transparent background
 */
export async function generateSubtitleLayerPNG(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): Promise<string> {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Clear canvas with transparent background
  ctx.clearRect(0, 0, width, height);

  // Draw dialogue bubble if provided
  if (dialogue && dialogue.text) {
    drawDialogueBubbleOnCanvas(ctx, width, height, dialogue);
  }

  // Draw SFX if provided
  if (sfx && sfx.text) {
    drawSFXOnCanvas(ctx, width, height, sfx);
  }

  // Convert to base64 PNG
  const buffer = canvas.toBuffer("image/png");
  return buffer.toString("base64");
}

/**
 * Generate subtitle layer data as JSON
 */
export function generateSubtitleLayerJSON(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): SubtitleLayerData {
  const data: SubtitleLayerData = {};

  if (dialogue && dialogue.text) {
    const bounds = calculateDialogueBounds(width, height, dialogue);
    data.dialogue = {
      text: dialogue.text,
      position: dialogue.position || "bottom_center",
      style: dialogue.style || "speech_bubble",
      bounds,
    };
  }

  if (sfx && sfx.text) {
    const bounds = calculateSFXBounds(width, height, sfx);
    data.sfx = [{
      text: sfx.text,
      style: sfx.style,
      position: sfx.position,
      bounds,
    }];
  }

  return data;
}

/**
 * Generate subtitle layer as SVG
 */
export function generateSubtitleLayerSVG(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): string {
  let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">\n`;

  // Add dialogue bubble
  if (dialogue && dialogue.text) {
    svg += generateDialogueSVG(width, height, dialogue);
  }

  // Add SFX
  if (sfx && sfx.text) {
    svg += generateSFXSVG(width, height, sfx);
  }

  svg += "</svg>";
  return svg;
}

/**
 * Draw dialogue bubble on canvas (same logic as textOverlay.ts but for subtitle layer)
 */
function drawDialogueBubbleOnCanvas(
  ctx: CanvasContext,
  width: number,
  height: number,
  config: DialogueConfig
): void {
  const { text, position = "bottom_center", style = "speech_bubble" } = config;

  const padding = 40;
  const maxWidth = width * 0.6;
  const fontSize = Math.max(24, Math.min(36, width / 25));
  const lineHeight = fontSize * 1.2;
  const bubblePadding = 20;

  ctx.font = `${fontSize}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Measure text and wrap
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

  // Calculate position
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
    default:
      bubbleX = width / 2;
      bubbleY = height - bubbleHeight / 2 - padding;
  }

  // Draw bubble
  ctx.save();
  ctx.fillStyle = style === "thought_bubble" ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 255, 255, 0.95)";
  ctx.strokeStyle = "#333333";
  ctx.lineWidth = 3;

  const radius = 15;
  ctx.beginPath();
  ctx.moveTo(bubbleX - bubbleWidth / 2 + radius, bubbleY - bubbleHeight / 2);
  ctx.lineTo(bubbleX + bubbleWidth / 2 - radius, bubbleY - bubbleHeight / 2);
  ctx.quadraticCurveTo(bubbleX + bubbleWidth / 2, bubbleY - bubbleHeight / 2, bubbleX + bubbleWidth / 2, bubbleY - bubbleHeight / 2 + radius);
  ctx.lineTo(bubbleX + bubbleWidth / 2, bubbleY + bubbleHeight / 2 - radius);
  ctx.quadraticCurveTo(bubbleX + bubbleWidth / 2, bubbleY + bubbleHeight / 2, bubbleX + bubbleWidth / 2 - radius, bubbleY + bubbleHeight / 2);

  if (style === "speech_bubble" && position.includes("bottom")) {
    const tailSize = 20;
    ctx.lineTo(bubbleX - tailSize / 2, bubbleY + bubbleHeight / 2);
    ctx.lineTo(bubbleX, bubbleY + bubbleHeight / 2 + tailSize);
    ctx.lineTo(bubbleX + tailSize / 2, bubbleY + bubbleHeight / 2);
  }

  ctx.lineTo(bubbleX - bubbleWidth / 2 + radius, bubbleY + bubbleHeight / 2);
  ctx.quadraticCurveTo(bubbleX - bubbleWidth / 2, bubbleY + bubbleHeight / 2, bubbleX - bubbleWidth / 2, bubbleY + bubbleHeight / 2 - radius);
  ctx.lineTo(bubbleX - bubbleWidth / 2, bubbleY - bubbleHeight / 2 + radius);
  ctx.quadraticCurveTo(bubbleX - bubbleWidth / 2, bubbleY - bubbleHeight / 2, bubbleX - bubbleWidth / 2 + radius, bubbleY - bubbleHeight / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Draw text
  ctx.fillStyle = "#000000";
  const startY = bubbleY - (lines.length - 1) * lineHeight / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, bubbleX, startY + index * lineHeight);
  });

  ctx.restore();
}

/**
 * Draw SFX on canvas
 */
function drawSFXOnCanvas(
  ctx: CanvasContext,
  width: number,
  height: number,
  config: SFXConfig
): void {
  const { text, style, position } = config;

  const fontSize = style === "bold_japanese" ? Math.max(48, width / 15) : Math.max(36, width / 20);
  const fontWeight = style === "subtle" ? "normal" : "bold";

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px Arial, "Noto Sans JP", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const metrics = ctx.measureText(text);
  const textWidth = metrics.width;
  const textHeight = fontSize;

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
      textX = width / 2;
      textY = height / 2;
  }

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = style === "subtle" ? 2 : 4;
  ctx.fillStyle = style === "subtle" ? "rgba(0, 0, 0, 0.7)" : "#000000";

  ctx.strokeText(text, textX, textY);
  ctx.fillText(text, textX, textY);

  ctx.restore();
}

/**
 * Calculate dialogue bounds for JSON export
 */
function calculateDialogueBounds(
  width: number,
  height: number,
  config: DialogueConfig
): { x: number; y: number; width: number; height: number } {
  const padding = 40;
  const maxWidth = width * 0.6;
  const fontSize = Math.max(24, Math.min(36, width / 25));
  const lineHeight = fontSize * 1.2;
  const bubblePadding = 20;

  // Estimate text width (simplified)
  const estimatedTextWidth = config.text.length * (fontSize * 0.6);
  const bubbleWidth = Math.min(maxWidth + bubblePadding * 2, estimatedTextWidth + bubblePadding * 2);
  const bubbleHeight = Math.ceil((config.text.length / 20) * lineHeight) + bubblePadding * 2;

  let x: number, y: number;
  switch (config.position) {
    case "bottom_center":
      x = (width - bubbleWidth) / 2;
      y = height - bubbleHeight - padding;
      break;
    case "top_center":
      x = (width - bubbleWidth) / 2;
      y = padding;
      break;
    case "top_left":
      x = padding;
      y = padding;
      break;
    case "top_right":
      x = width - bubbleWidth - padding;
      y = padding;
      break;
    case "bottom_left":
      x = padding;
      y = height - bubbleHeight - padding;
      break;
    case "bottom_right":
      x = width - bubbleWidth - padding;
      y = height - bubbleHeight - padding;
      break;
    default:
      x = (width - bubbleWidth) / 2;
      y = height - bubbleHeight - padding;
  }

  return { x, y, width: bubbleWidth, height: bubbleHeight };
}

/**
 * Calculate SFX bounds for JSON export
 */
function calculateSFXBounds(
  width: number,
  height: number,
  config: SFXConfig
): { x: number; y: number; width: number; height: number } {
  const fontSize = config.style === "bold_japanese" ? Math.max(48, width / 15) : Math.max(36, width / 20);
  const estimatedWidth = config.text.length * (fontSize * 0.7);
  const estimatedHeight = fontSize;

  let x: number, y: number;
  switch (config.position) {
    case "impact_center":
      x = (width - estimatedWidth) / 2;
      y = (height - estimatedHeight) / 2;
      break;
    case "top_right":
      x = width - estimatedWidth - 40;
      y = 40;
      break;
    case "top_left":
      x = 40;
      y = 40;
      break;
    case "bottom_left":
      x = 40;
      y = height - estimatedHeight - 40;
      break;
    case "bottom_right":
      x = width - estimatedWidth - 40;
      y = height - estimatedHeight - 40;
      break;
    default:
      x = (width - estimatedWidth) / 2;
      y = (height - estimatedHeight) / 2;
  }

  return { x, y, width: estimatedWidth, height: estimatedHeight };
}

/**
 * Generate dialogue SVG
 */
function generateDialogueSVG(
  width: number,
  height: number,
  config: DialogueConfig
): string {
  const bounds = calculateDialogueBounds(width, height, config);
  const { x, y, width: w, height: h } = bounds;
  const radius = 15;

  let svg = `  <!-- Dialogue Bubble -->\n`;
  svg += `  <g>\n`;
  
  // Bubble path
  svg += `    <path d="M ${x + radius} ${y} L ${x + w - radius} ${y} Q ${x + w} ${y} ${x + w} ${y + radius} L ${x + w} ${y + h - radius} Q ${x + w} ${y + h} ${x + w - radius} ${y + h} L ${x + radius} ${y + h} Q ${x} ${y + h} ${x} ${y + h - radius} L ${x} ${y + radius} Q ${x} ${y} ${x + radius} ${y} Z" fill="white" stroke="black" stroke-width="3"/>\n`;
  
  // Text
  svg += `    <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="24" fill="black">${escapeXml(config.text)}</text>\n`;
  svg += `  </g>\n`;

  return svg;
}

/**
 * Generate SFX SVG
 */
function generateSFXSVG(
  width: number,
  height: number,
  config: SFXConfig
): string {
  const bounds = calculateSFXBounds(width, height, config);
  const { x, y, width: w, height: h } = bounds;
  const fontSize = config.style === "bold_japanese" ? 48 : 36;
  const fontWeight = config.style === "subtle" ? "normal" : "bold";

  let svg = `  <!-- SFX -->\n`;
  svg += `  <g>\n`;
  svg += `    <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, 'Noto Sans JP', sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="black" stroke="white" stroke-width="${config.style === "subtle" ? 2 : 4}">${escapeXml(config.text)}</text>\n`;
  svg += `  </g>\n`;

  return svg;
}

/**
 * Escape XML special characters
 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

