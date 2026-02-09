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

// Re-export types
export type { DialogueConfig, SFXConfig } from "./textDrawing";

// Use a lightweight runtime type to avoid importing canvas at module load time.
type CanvasContext = any;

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

// ============================================================================
// PNG Generation
// ============================================================================

export async function generateSubtitleLayerPNG(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): Promise<string> {
  const { createCanvas } = await import("canvas");
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  if (dialogue?.text) {
    drawDialogueBubbleOnCanvas(ctx, width, height, dialogue);
  }

  if (sfx?.text) {
    drawSFXOnCanvas(ctx, width, height, sfx);
  }

  const buffer = canvas.toBuffer("image/png");
  return buffer.toString("base64");
}

// ============================================================================
// JSON Generation
// ============================================================================

export function generateSubtitleLayerJSON(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): SubtitleLayerData {
  const data: SubtitleLayerData = {};

  if (dialogue?.text) {
    const bounds = calculateDialogueBoundsEstimate(width, height, dialogue);
    data.dialogue = {
      text: dialogue.text,
      position: dialogue.position || "bottom_center",
      style: dialogue.style || "speech_bubble",
      bounds,
    };
  }

  if (sfx?.text) {
    const bounds = calculateSFXBoundsEstimate(width, height, sfx);
    data.sfx = [{
      text: sfx.text,
      style: sfx.style,
      position: sfx.position,
      bounds,
    }];
  }

  return data;
}

// ============================================================================
// SVG Generation
// ============================================================================

export function generateSubtitleLayerSVG(
  width: number,
  height: number,
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): string {
  let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">\n`;

  if (dialogue?.text) {
    svg += generateDialogueSVG(width, height, dialogue);
  }

  if (sfx?.text) {
    svg += generateSFXSVG(width, height, sfx);
  }

  svg += "</svg>";
  return svg;
}

// ============================================================================
// Canvas Drawing (using shared utilities)
// ============================================================================

function drawDialogueBubbleOnCanvas(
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
  const startY = bubbleY - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, bubbleX, startY + index * lineHeight);
  });

  ctx.restore();
}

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

function drawSFXOnCanvas(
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
    width, height, metrics.width, fontSize, position
  );

  const colors = getSFXColors(style);
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = colors.strokeWidth;
  ctx.fillStyle = colors.fill;

  ctx.strokeText(text, textX, textY);
  ctx.fillText(text, textX, textY);
  ctx.restore();
}

// ============================================================================
// Bounds Calculation (for JSON export)
// ============================================================================

function calculateDialogueBoundsEstimate(
  width: number,
  height: number,
  config: DialogueConfig
): { x: number; y: number; width: number; height: number } {
  const fontSize = calculateFontSize(width);
  const lineHeight = fontSize * TEXT_CONFIG.lineHeight;
  const { padding, bubblePadding, maxWidthRatio } = TEXT_CONFIG;
  const maxWidth = width * maxWidthRatio;

  const estimatedTextWidth = config.text.length * (fontSize * 0.6);
  const bubbleWidth = Math.min(maxWidth + bubblePadding * 2, estimatedTextWidth + bubblePadding * 2);
  const bubbleHeight = Math.ceil((config.text.length / 20) * lineHeight) + bubblePadding * 2;

  const position = config.position || "bottom_center";
  let x: number, y: number;

  switch (position) {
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

function calculateSFXBoundsEstimate(
  width: number,
  height: number,
  config: SFXConfig
): { x: number; y: number; width: number; height: number } {
  const fontSize = calculateSFXFontSize(width, config.style);
  const estimatedWidth = config.text.length * (fontSize * 0.7);
  const estimatedHeight = fontSize;
  const margin = 40;

  let x: number, y: number;
  switch (config.position) {
    case "impact_center":
      x = (width - estimatedWidth) / 2;
      y = (height - estimatedHeight) / 2;
      break;
    case "top_right":
      x = width - estimatedWidth - margin;
      y = margin;
      break;
    case "top_left":
      x = margin;
      y = margin;
      break;
    case "bottom_left":
      x = margin;
      y = height - estimatedHeight - margin;
      break;
    case "bottom_right":
      x = width - estimatedWidth - margin;
      y = height - estimatedHeight - margin;
      break;
    default:
      x = (width - estimatedWidth) / 2;
      y = (height - estimatedHeight) / 2;
  }

  return { x, y, width: estimatedWidth, height: estimatedHeight };
}

// ============================================================================
// SVG Helpers
// ============================================================================

function generateDialogueSVG(width: number, height: number, config: DialogueConfig): string {
  const bounds = calculateDialogueBoundsEstimate(width, height, config);
  const { x, y, width: w, height: h } = bounds;
  const radius = TEXT_CONFIG.bubbleRadius;

  return `  <g>
    <path d="M ${x + radius} ${y} L ${x + w - radius} ${y} Q ${x + w} ${y} ${x + w} ${y + radius} L ${x + w} ${y + h - radius} Q ${x + w} ${y + h} ${x + w - radius} ${y + h} L ${x + radius} ${y + h} Q ${x} ${y + h} ${x} ${y + h - radius} L ${x} ${y + radius} Q ${x} ${y} ${x + radius} ${y} Z" fill="white" stroke="black" stroke-width="3"/>
    <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="24" fill="black">${escapeXml(config.text)}</text>
  </g>\n`;
}

function generateSFXSVG(width: number, height: number, config: SFXConfig): string {
  const bounds = calculateSFXBoundsEstimate(width, height, config);
  const { x, y, width: w, height: h } = bounds;
  const fontSize = config.style === "bold_japanese" ? 48 : 36;
  const fontWeight = config.style === "subtle" ? "normal" : "bold";
  const strokeWidth = config.style === "subtle" ? 2 : 4;

  return `  <g>
    <text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, 'Noto Sans JP', sans-serif" font-size="${fontSize}" font-weight="${fontWeight}" fill="black" stroke="white" stroke-width="${strokeWidth}">${escapeXml(config.text)}</text>
  </g>\n`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
