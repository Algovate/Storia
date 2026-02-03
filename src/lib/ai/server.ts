/**
 * AI Module Server Exports
 * 
 * This module exports AI functionality that is safe for server-side use only.
 * It includes the unified AI client and providers that may depend on Node.js APIs.
 * 
 * Importing this module in client-side code will cause build errors.
 */

// Re-export shared client code
export { unifiedAI as genAI } from "./unifiedClient";

export {
    generateReferenceImage,
    generateSceneImage,
    generatePanelImage,
} from "./imageGenerator";
export type { ImageGenerationResult } from "./config";
