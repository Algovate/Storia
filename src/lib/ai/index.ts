/**
 * AI Module Exports
 * 
 * This module provides a unified export point for AI-related functions.
 * Functions are re-exported from their respective source modules for
 * backward compatibility.
 * 
 * Eventually, the implementation will be moved entirely into this module.
 */

// Re-export story functions
export {
    parseStory,
    generateStory,
    improveStory,
} from "./storyEngine";

export { analyzeItems } from "./story/itemAnalysis";

// Re-export image generation functions
// export {
//     generateReferenceImage,
//     generateSceneImage,
//     generatePanelImage,
// } from "./imageGenerator"; // Moved to server.ts to prevent client leakage

export type {
    CharacterReferenceInput,
    HighFidelityOptions,
} from "./imageGenerator";

export {
    calculateImageSimilarity,
    type SimilarityResult,
} from "./visionAnalysis";

// Re-export configuration and utilities
// export { unifiedAI as genAI } from "./unifiedClient"; // Moved to server.ts to prevent client leakage
export type { ImageGenerationResult } from "./config";
