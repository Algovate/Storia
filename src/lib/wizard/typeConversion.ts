/**
 * Wizard Type Conversion Utilities
 * 
 * Converts wizard-specific types (AnalyzedCharacter, AnalyzedScene) 
 * to StoryService-compatible types (ParsedCharacter, ParsedScene)
 */

import type { AnalyzedCharacter, AnalyzedScene } from "@/lib/ai/story/types";
import type { ParsedCharacter, ParsedScene } from "@/lib/types/story";

/**
 * Convert AnalyzedCharacter to ParsedCharacter
 */
export function convertCharacters(characters: AnalyzedCharacter[]): ParsedCharacter[] {
    return characters.map((char) => ({
        name: char.name,
        appearance: char.appearance || "",
        clothing: char.clothing || "",
        colors: char.colors || "",
        description: char.description || "",
        isMain: false, // Wizard doesn't track isMain, default to false
        gender: char.gender,
        ageRange: char.ageRange,
        personality: char.personality,
        storyRole: char.storyRole,
        seriesCharacterRef: char.seriesCharacterRef,
    }));
}

/**
 * Convert AnalyzedScene to ParsedScene
 */
export function convertScenes(scenes: AnalyzedScene[]): ParsedScene[] {
    return scenes.map((scene, idx) => ({
        order: idx + 1,
        name: scene.name,
        description: scene.description || "",
        mood: scene.mood,
        setting: scene.setting,
        seriesLocationRef: scene.seriesLocationRef,
        panels:
            scene.panels?.map((panel, pIdx) => ({
                order: pIdx + 1,
                action: panel.action,
                dialogue: panel.dialogue,
                dialogueSpeakerName: panel.dialogueSpeakerName,

                charactersOnScreen: panel.charactersOnScreen,
                itemsOnScreen: panel.itemsOnScreen,
                emotion: panel.emotion,
                cameraType: panel.cameraType,
                cameraAngle: panel.cameraAngle,
                shotReason: panel.shotReason,
                evidenceRefs: panel.evidenceRefs,
                estimatedDuration: panel.estimatedDuration,
                shotTimeline: panel.shotTimeline,
                startFrame: panel.startFrame,
            })) || [],
    }));
}

/**
 * Convert both characters and scenes in one call
 */
export function convertWizardData(
    characters: AnalyzedCharacter[],
    scenes: AnalyzedScene[]
): { characters: ParsedCharacter[]; scenes: ParsedScene[] } {
    return {
        characters: convertCharacters(characters),
        scenes: convertScenes(scenes),
    };
}
