import { createCanvas, loadImage } from "canvas";

// Type alias for canvas context
type CanvasContext = ReturnType<ReturnType<typeof createCanvas>["getContext"]>;

/**
 * Dialogue Configuration
 */
export interface DialogueConfig {
  text: string;
  position?: "bottom_center" | "top_left" | "top_right" | "top_center" | "bottom_left" | "bottom_right" | "center";
  style?: "speech_bubble" | "thought_bubble";
}

/**
 * SFX (Sound Effect) Configuration
 */
export interface SFXConfig {
  text: string;
  style: "bold_japanese" | "bold_english" | "subtle";
  position: "impact_center" | "top_right" | "bottom_left" | "top_left" | "bottom_right" | string;
}

/**
 * Apply text overlay (dialogue bubbles and SFX) to an image
 * This is a post-processing step that adds text elements on top of the generated image
 */
export async function applyTextOverlay(
  imageData: string, // Base64 encoded image
  dialogue?: DialogueConfig,
  sfx?: SFXConfig
): Promise<string> {
  if (!dialogue && !sfx) {
    return imageData;
  }

  try {
    // Convert base64 to buffer
    const imageBuffer = Buffer.from(imageData, "base64");

    // Load image to get dimensions
    const img = await loadImage(imageBuffer);
    const width = img.width;
    const height = img.height;

    // Create canvas
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // Draw original image
    ctx.drawImage(img, 0, 0);

    // Apply dialogue bubble if provided
    if (dialogue && dialogue.text) {
      drawDialogueBubble(ctx, width, height, dialogue);
    }

    // Apply SFX if provided
    if (sfx && sfx.text) {
      drawSFX(ctx, width, height, sfx);
    }

    // Convert canvas back to base64
    const resultBuffer = canvas.toBuffer("image/png");
    return resultBuffer.toString("base64");
  } catch (error) {
    console.error("Failed to apply text overlay:", error);
    // Return original image if overlay application fails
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

  const startY = bubbleY - (lines.length - 1) * lineHeight / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, bubbleX, startY + index * lineHeight);
  });

  ctx.restore();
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

