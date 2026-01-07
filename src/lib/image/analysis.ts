import sharp from "sharp";

/**
 * Color Histogram for similarity comparison
 */
export interface ColorHistogram {
  dominantColors: Array<{
    r: number;
    g: number;
    b: number;
    percentage: number;
  }>;
  averageColor: {
    r: number;
    g: number;
    b: number;
  };
}

/**
 * Calculate color histogram from base64 image data
 * Extracts dominant colors and average color for comparison
 */
export async function calculateColorHistogram(
  imageData: string
): Promise<ColorHistogram> {
  try {
    // Convert base64 to buffer
    const imageBuffer = Buffer.from(imageData, "base64");

    // Get image metadata and raw pixel data
    const { data, info } = await sharp(imageBuffer)
      .resize(200, 200, { fit: "inside" }) // Resize for performance
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height, channels } = info;
    const pixelCount = width * height;

    // Calculate color frequencies
    const colorMap = new Map<string, number>();
    let totalR = 0;
    let totalG = 0;
    let totalB = 0;

    for (let i = 0; i < data.length; i += channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Quantize colors to reduce noise (group similar colors)
      const quantizedR = Math.floor(r / 16) * 16;
      const quantizedG = Math.floor(g / 16) * 16;
      const quantizedB = Math.floor(b / 16) * 16;

      const colorKey = `${quantizedR},${quantizedG},${quantizedB}`;
      colorMap.set(colorKey, (colorMap.get(colorKey) || 0) + 1);

      totalR += r;
      totalG += g;
      totalB += b;
    }

    // Calculate average color
    const averageColor = {
      r: Math.round(totalR / pixelCount),
      g: Math.round(totalG / pixelCount),
      b: Math.round(totalB / pixelCount),
    };

    // Get top 10 dominant colors
    const sortedColors = Array.from(colorMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([colorKey, count]) => {
        const [r, g, b] = colorKey.split(",").map(Number);
        return {
          r,
          g,
          b,
          percentage: (count / pixelCount) * 100,
        };
      });

    return {
      dominantColors: sortedColors,
      averageColor,
    };
  } catch (error) {
    console.error("Failed to calculate color histogram:", error);
    // Return default histogram on error
    return {
      dominantColors: [],
      averageColor: { r: 128, g: 128, b: 128 },
    };
  }
}

/**
 * Calculate color saturation (how vibrant/pure the color is)
 * Higher saturation colors are more likely to be character colors
 */
function calculateColorSaturation(color: { r: number; g: number; b: number }): number {
  const max = Math.max(color.r, color.g, color.b);
  const min = Math.min(color.r, color.g, color.b);
  const delta = max - min;
  if (max === 0) return 0;
  return delta / max;
}

/**
 * Calculate color similarity between two histograms
 * Compares dominant colors and average color with improved matching
 * Returns similarity score 0.0-1.0
 */
export function calculateColorHistogramSimilarity(
  histogram1: ColorHistogram,
  histogram2: ColorHistogram
): number {
  try {
    // 1. Compare average colors (weight: 20% - reduced from 30%)
    const avgColorDiff = calculateColorDistance(
      histogram1.averageColor,
      histogram2.averageColor
    );
    // Normalize by max possible distance (255 * sqrt(3) ≈ 441)
    const avgColorSimilarity = 1 - Math.min(avgColorDiff / 441, 1);

    // 2. Compare dominant colors with improved matching (weight: 80% - increased from 70%)
    let dominantColorSimilarity = 0;
    if (
      histogram1.dominantColors.length > 0 &&
      histogram2.dominantColors.length > 0
    ) {
      // Improved matching: use bidirectional matching for better accuracy
      const matchedColors1: number[] = [];
      const matchedColors2: number[] = [];

      // Match histogram1 colors to histogram2
      for (const color1 of histogram1.dominantColors.slice(0, 5)) {
        let bestMatch = 0;
        for (const color2 of histogram2.dominantColors.slice(0, 5)) {
          const distance = calculateColorDistance(color1, color2);
          const similarity = 1 - Math.min(distance / 441, 1);
          bestMatch = Math.max(bestMatch, similarity);
        }
        matchedColors1.push(bestMatch);
      }

      // Match histogram2 colors to histogram1 (bidirectional)
      for (const color2 of histogram2.dominantColors.slice(0, 5)) {
        let bestMatch = 0;
        for (const color1 of histogram1.dominantColors.slice(0, 5)) {
          const distance = calculateColorDistance(color1, color2);
          const similarity = 1 - Math.min(distance / 441, 1);
          bestMatch = Math.max(bestMatch, similarity);
        }
        matchedColors2.push(bestMatch);
      }

      // Calculate weighted similarity with saturation boost for character colors
      const weightedSimilarity1 = matchedColors1.reduce((sum, sim, idx) => {
        const color = histogram1.dominantColors[idx];
        if (!color) return sum;
        const weight = color.percentage / 100;
        const saturation = calculateColorSaturation(color);
        // Boost weight for high-saturation colors (likely character colors)
        const saturationBoost = 1 + (saturation * 0.3); // Up to 30% boost
        return sum + sim * weight * saturationBoost;
      }, 0);

      const weightedSimilarity2 = matchedColors2.reduce((sum, sim, idx) => {
        const color = histogram2.dominantColors[idx];
        if (!color) return sum;
        const weight = color.percentage / 100;
        const saturation = calculateColorSaturation(color);
        const saturationBoost = 1 + (saturation * 0.3);
        return sum + sim * weight * saturationBoost;
      }, 0);

      // Use average of bidirectional matching for better accuracy
      dominantColorSimilarity = Math.min(
        (weightedSimilarity1 + weightedSimilarity2) / 2,
        1
      );
    }

    // Combined similarity: 20% average color + 80% dominant colors
    const combinedSimilarity =
      avgColorSimilarity * 0.2 + dominantColorSimilarity * 0.8;

    return Math.max(0, Math.min(1, combinedSimilarity));
  } catch (error) {
    console.error("Failed to calculate color similarity:", error);
    return 0.5; // Default similarity on error
  }
}

/**
 * Calculate Euclidean distance between two RGB colors
 * Returns distance 0-255*√3
 */
function calculateColorDistance(
  color1: { r: number; g: number; b: number },
  color2: { r: number; g: number; b: number }
): number {
  const dr = color1.r - color2.r;
  const dg = color1.g - color2.g;
  const db = color1.b - color2.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Calculate color similarity between two base64 images
 * Convenience function that combines histogram calculation and comparison
 */
export async function calculateColorSimilarity(
  image1Data: string,
  image2Data: string
): Promise<number> {
  const histogram1 = await calculateColorHistogram(image1Data);
  const histogram2 = await calculateColorHistogram(image2Data);
  return calculateColorHistogramSimilarity(histogram1, histogram2);
}

