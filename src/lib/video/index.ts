/**
 * Video module exports
 * Central export point for all video-related utilities
 */

// AI video prompt building
export * from './aiSoraPrompt';
// Re-export helper functions from videoPromptBuilder (still used for camera/emotion descriptions)
export { getCameraMotionDescription, getEmotionDescription } from './videoPromptBuilder';
// Note: buildStandardVideoPrompt has been moved to templatePromptBuilder.ts and uses unified template engine

// Video stitching and processing
export * from './videoStitcher';
export * from './videoStitcherUtils';
export * from './videoUtils';
export * from './collectionStitcher';
export { extractFrame, stitchVideos, mixAudioWithVideo, convertToPublicUrl, resolvePath } from './core';

// Video mixing
export * from './mixing';

// Duration budgeting
export * from './durationBudget';

// Model capabilities
export * from './modelCapabilities';
