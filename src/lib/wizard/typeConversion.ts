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
        profession: char.profession,
        storyRole: char.storyRole,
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
        panels:
            scene.panels?.map((panel, pIdx) => ({
                order: pIdx + 1,
                action: panel.action,
                dialogue: panel.dialogue,
                narration: panel.narration,
                charactersOnScreen: panel.charactersOnScreen,
                itemsOnScreen: panel.itemsOnScreen,
                emotion: panel.emotion,
                cameraType: panel.cameraType,
                cameraAngle: panel.cameraAngle,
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
