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
 * Calculate color similarity between two histograms
 * Compares dominant colors and average color
 * Returns similarity score 0.0-1.0
 */
export function calculateColorHistogramSimilarity(
  histogram1: ColorHistogram,
  histogram2: ColorHistogram
): number {
  try {
    // 1. Compare average colors (weight: 30%)
    const avgColorDiff = calculateColorDistance(
      histogram1.averageColor,
      histogram2.averageColor
    );
    const avgColorSimilarity = 1 - Math.min(avgColorDiff / 255, 1);

    // 2. Compare dominant colors (weight: 70%)
    let dominantColorSimilarity = 0;
    if (
      histogram1.dominantColors.length > 0 &&
      histogram2.dominantColors.length > 0
    ) {
      // Match dominant colors between histograms
      const matchedColors: number[] = [];

      for (const color1 of histogram1.dominantColors.slice(0, 5)) {
        let bestMatch = 0;
        for (const color2 of histogram2.dominantColors.slice(0, 5)) {
          const similarity = 1 - calculateColorDistance(color1, color2) / 255;
          bestMatch = Math.max(bestMatch, similarity);
        }
        matchedColors.push(bestMatch);
      }

      // Weight by color percentage
      const weightedSimilarity = matchedColors.reduce((sum, sim, idx) => {
        const weight =
          histogram1.dominantColors[idx]?.percentage || 0;
        return sum + sim * (weight / 100);
      }, 0);

      dominantColorSimilarity = Math.min(weightedSimilarity, 1);
    }

    // Combined similarity: 30% average color + 70% dominant colors
    const combinedSimilarity =
      avgColorSimilarity * 0.3 + dominantColorSimilarity * 0.7;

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

