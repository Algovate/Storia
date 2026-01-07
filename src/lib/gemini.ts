/**
 * Gemini AI functions for story generation and image processing
 * Configuration and utilities are imported from geminiConfig.ts
 * File operations are imported from imageOperations.ts
 * 
 * REFACTOR NOTE: Logic has been moved to separate modules in `src/lib/ai/`
 */

// Re-export config, types, and utilities
export {
  genAI,
  MODEL_CONFIG,
  TEXT_MODEL,
  IMAGE_MODEL,
  DEFAULT_SIMILARITY_SCORE,
  type ModelConfig,
  type ImageGenerationResult,
  extractImageFromResponse,
  buildContentArray,
  withRetry,
} from "./geminiConfig";

// Re-export image operations
export { saveImageToFile, generateThumbnail } from "./image/operations";

// Re-export Feature Modules
export * from "./ai/storyEngine";
export * from "./ai/imageGenerator";
export * from "./ai/visionAnalysis";
export * from "./ai/analyzeCharacter";
