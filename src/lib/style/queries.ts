
// Type definition for the query result with safe patch for styleLocks
// We define the select object to reuse it for both runtime query and compile-time type inference

export const episodeStyleSelect = {
    representationType: true,
    stylePreset: true,
    styleDetail: true,
    globalNegativePrompt: true,
    colorPalette: true,
    lightingStyle: true,
    textureStyle: true,
    cinematicStyle: true,
    toneGuideline: true,
    styleReferenceImages: true,
    imageGenModel: true,
    aspectRatio: true,
    series: {
        select: {
            representationType: true,
            stylePreset: true,
            styleDetail: true,
            globalNegativePrompt: true,
            colorPalette: true,
            lightingStyle: true,
            textureStyle: true,
            cinematicStyle: true,
            toneGuideline: true,
            styleReferenceImages: true,
            styleLocks: true
        }
    }
};
