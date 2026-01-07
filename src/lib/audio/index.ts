/**
 * Audio Library Exports
 * Central export point for all audio-related utilities
 */

// Core TTS generation
export * from './generation';

// Sound design and analysis
export * from './soundDesign';
export * from './soundDesignAnalysis';

// Audio mixing and processing
export * from './audioMixer';

// Director and planning
export * from './directorPlan';

// Suno integration
export * from './sunoPromptBuilder';
export * from './sunoSoundDesignGenerator';

// SFX Categories and Types
export {
    SFX_CATEGORIES,
    type SFXCategory,
    type SFXSubcategory,
    type EnhancedSoundEffect,
    getCategoryKeys,
    getCategoryInfo,
    getSubcategoryLabels,
    matchesCategorySearch,
} from './sfxCategories';

// Enhanced SFX Library
export {
    ENHANCED_SFX_LIBRARY,
    getAllSFX,
    getEnhancedSfxById,
    getSfxByCategory,
    getSfxBySubcategory,
    searchSFX,
    getEnhancedDefaultSFXByType,
    getSfxGroupedByCategory,
    getLoopableSFX,
    getSfxByIntensity,
} from './sfxLibrary';

// SFX Runtime
export * from './sfxLibraryRuntime';

// SFX Resolver
export {
    resolveSFXPath,
    sfxFileExists,
    getSfxFilePath,
} from './sfxResolver';

// SFX Utilities
export {
    calculateSFXVolume,
    getTriggerTime,
    parseSoundDesignSpec,
} from './sfxUtils';
