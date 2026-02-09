// Use a lightweight runtime type to avoid importing canvas at module load time.
type CanvasContext = any;

/**
 * Comic FX Types
 */
export type FXType = "speed_lines" | "impact_burst" | "explosion" | "energy_glow";

/**
 * FX Configuration
 */
export interface FXConfig {
  type: FXType;
  strength: number; // 0.0 - 1.0
  direction?: string; // For speed_lines: "forward", "backward", "left", "right", etc.
}

/**
 * Apply comic FX effects to an image
 * This is a post-processing step that adds visual effects on top of the generated image
 */
export async function applyComicFX(
  imageData: string, // Base64 encoded image
  fxConfigs: FXConfig[]
): Promise<string> {
  if (!fxConfigs || fxConfigs.length === 0) {
    return imageData;
  }

  try {
    const { createCanvas, loadImage } = await import("canvas");
    // Convert base64 to buffer
    const imageBuffer = Buffer.from(imageData, "base64");

    // Load image into canvas to get dimensions
    const img = await loadImage(imageBuffer);
    const width = img.width;
    const height = img.height;

    // Create canvas with same dimensions
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // Draw original image
    ctx.drawImage(img, 0, 0);

    // Apply each FX effect
    for (const fxConfig of fxConfigs) {
      await applySingleFX(ctx, width, height, fxConfig);
    }

    // Convert canvas back to base64
    const resultBuffer = canvas.toBuffer("image/png");
    return resultBuffer.toString("base64");
  } catch (error) {
    console.error("Failed to apply comic FX:", error);
    // Return original image if FX application fails
    return imageData;
  }
}

/**
 * Apply a single FX effect to the canvas context
 */
async function applySingleFX(
  ctx: CanvasContext,
  width: number,
  height: number,
  fxConfig: FXConfig
): Promise<void> {
  const { type, strength, direction } = fxConfig;
  const alpha = strength; // Use strength as opacity

  switch (type) {
    case "speed_lines":
      drawSpeedLines(ctx, width, height, direction || "forward", alpha);
      break;
    case "impact_burst":
      drawImpactBurst(ctx, width, height, alpha);
      break;
    case "explosion":
      drawExplosion(ctx, width, height, alpha);
      break;
    case "energy_glow":
      drawEnergyGlow(ctx, width, height, alpha);
      break;
  }
}

/**
 * Draw speed lines effect
 */
function drawSpeedLines(
  ctx: CanvasContext,
  width: number,
  height: number,
  direction: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha * 0.6;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;

  const lineCount = Math.floor(width * 0.1);
  const spacing = width / lineCount;

  for (let i = 0; i < lineCount; i++) {
    const x = i * spacing + (Math.random() - 0.5) * spacing * 0.5;
    let startY: number, endY: number, startX: number, endX: number;

    switch (direction) {
      case "forward":
        startX = x;
        startY = height * 0.3;
        endX = x + width * 0.1;
        endY = height * 0.7;
        break;
      case "backward":
        startX = x + width * 0.1;
        startY = height * 0.3;
        endX = x;
        endY = height * 0.7;
        break;
      case "left":
        startX = width * 0.7;
        startY = x;
        endX = width * 0.3;
        endY = x + height * 0.1;
        break;
      case "right":
        startX = width * 0.3;
        startY = x;
        endX = width * 0.7;
        endY = x + height * 0.1;
        break;
      default:
        startX = x;
        startY = height * 0.3;
        endX = x + width * 0.1;
        endY = height * 0.7;
    }

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw impact burst effect
 */
function drawImpactBurst(
  ctx: CanvasContext,
  width: number,
  height: number,
  alpha: number
): void {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.15;

  ctx.save();
  ctx.globalAlpha = alpha * 0.5;

  // Draw radial lines
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  const lineCount = 16;

  for (let i = 0; i < lineCount; i++) {
    const angle = (i * 2 * Math.PI) / lineCount;
    const startRadius = radius * 0.7;
    const endRadius = radius * 1.5;

    ctx.beginPath();
    ctx.moveTo(
      centerX + Math.cos(angle) * startRadius,
      centerY + Math.sin(angle) * startRadius
    );
    ctx.lineTo(
      centerX + Math.cos(angle) * endRadius,
      centerY + Math.sin(angle) * endRadius
    );
    ctx.stroke();
  }

  // Draw central burst
  const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
  gradient.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  gradient.addColorStop(0.5, `rgba(255, 200, 0, ${alpha * 0.5})`);
  gradient.addColorStop(1, `rgba(255, 255, 255, 0)`);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
  ctx.fill();

  ctx.restore();
}

/**
 * Draw explosion effect
 */
function drawExplosion(
  ctx: CanvasContext,
  width: number,
  height: number,
  alpha: number
): void {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.2;

  ctx.save();
  ctx.globalAlpha = alpha * 0.7;

  // Draw multiple explosion rings
  for (let i = 0; i < 3; i++) {
    const ringRadius = radius * (1 + i * 0.3);
    const ringAlpha = alpha * (1 - i * 0.3);

    const gradient = ctx.createRadialGradient(
      centerX,
      centerY,
      ringRadius * 0.5,
      centerX,
      centerY,
      ringRadius
    );
    gradient.addColorStop(0, `rgba(255, 100, 0, ${ringAlpha})`);
    gradient.addColorStop(0.5, `rgba(255, 200, 0, ${ringAlpha * 0.7})`);
    gradient.addColorStop(1, `rgba(255, 255, 255, 0)`);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, ringRadius, 0, 2 * Math.PI);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draw energy glow effect
 */
function drawEnergyGlow(
  ctx: CanvasContext,
  width: number,
  height: number,
  alpha: number
): void {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(width, height) * 0.1;

  ctx.save();
  ctx.globalAlpha = alpha * 0.6;

  // Draw glowing energy field
  const gradient = ctx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    radius * 2
  );
  gradient.addColorStop(0, `rgba(0, 200, 255, ${alpha})`);
  gradient.addColorStop(0.5, `rgba(100, 150, 255, ${alpha * 0.7})`);
  gradient.addColorStop(1, `rgba(200, 200, 255, 0)`);

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 2, 0, 2 * Math.PI);
  ctx.fill();

  // Draw energy particles
  ctx.strokeStyle = `rgba(150, 200, 255, ${alpha})`;
  ctx.lineWidth = 2;

  for (let i = 0; i < 20; i++) {
    const angle = (i * 2 * Math.PI) / 20;
    const startRadius = radius;
    const endRadius = radius * 1.5;

    ctx.beginPath();
    ctx.moveTo(
      centerX + Math.cos(angle) * startRadius,
      centerY + Math.sin(angle) * startRadius
    );
    ctx.lineTo(
      centerX + Math.cos(angle) * endRadius,
      centerY + Math.sin(angle) * endRadius
    );
    ctx.stroke();
  }

  ctx.restore();
}
