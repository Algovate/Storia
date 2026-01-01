/**
 * AI Module Exports
 * 
 * This module provides a unified export point for AI-related functions.
 * Functions are re-exported from their respective source modules for
 * backward compatibility.
 * 
 * Eventually, the implementation will be moved entirely into this module.
 */

// Re-export story functions from gemini.ts (primary source of truth)
export {
    parseStory,
    generateStory,
    improveStory,
} from "../gemini";

// Re-export image generation functions from gemini.ts
export {
    generateReferenceImage,
    generateSceneImage,
    generatePanelImage,
    calculateImageSimilarity,
    type CharacterReferenceInput,
    type HighFidelityOptions,
} from "../gemini";

// Re-export configuration and utilities
export {
    genAI,
    MODEL_CONFIG,
    TEXT_MODEL,
    IMAGE_MODEL,
    DEFAULT_SIMILARITY_SCORE,
    type ModelConfig,
    type ImageGenerationResult,
    type SimilarityResult,
} from "../gemini";
