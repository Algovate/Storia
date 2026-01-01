import prisma from "@/lib/db";
import { transformCharacters, voiceIdToVoiceConfig } from "@/lib/characterUtils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voiceRecommender";

// Types based on the parsed data structure
interface ParsedCharacter {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string[] | string;
    gender?: string;
    ageRange?: string;
    profession?: string;
    storyRole?: string;
    personality?: string;
}

interface ParsedPanel {
    action: string;
    evidenceRefs?: string | string[];
    shotReason?: string;
    emotion?: string;
    cameraType?: string;
    cameraAngle?: string;
    rhythmTag?: string;
    dialogue?: string;
    narration?: string;
    charactersOnScreen?: string[];
    characterConstraints?: any;
    promptConstraints?: any;
}

interface ParsedScene {
    name?: string;
    description: string;
    mood?: string;
    setting?: string;
    evidenceRefs?: string | string[];
    evidenceNote?: string;
    sceneReason?: string;
    panels: ParsedPanel[];
}

interface ParsedStoryData {
    characters: ParsedCharacter[];
    scenes: ParsedScene[];
}

export class StoryService {
    /**
     * Save parsed story data to the database
     */
    static async saveParsedStory(
        projectId: string,
        rawText: string,
        parsedData: ParsedStoryData,
        comicMode: string,
        narrationPreference: "auto" | "low" | "none" = "auto"
    ) {
        // Clear existing data
        await prisma.story.deleteMany({ where: { projectId } });
        await prisma.character.deleteMany({ where: { projectId } });
        await prisma.panel.deleteMany({ where: { projectId } });

        // Create story
        const story = await prisma.story.create({
            data: { projectId, rawText },
        });

        // Create characters
        const characters = await Promise.all(
            parsedData.characters.map((char, index) =>
                prisma.character.create({
                    data: {
                        projectId,
                        name: char.name,
                        description: char.description,
                        appearance: char.appearance,
                        clothing: char.clothing,
                        colors: Array.isArray(char.colors) ? char.colors.join(", ") : (char.colors || ""),
                        isMain: index === 0,
                        gender: char.gender || null,
                        ageRange: char.ageRange || null,
                        profession: char.profession || null,
                        storyRole: char.storyRole || null,
                        personality: char.personality || null,
                    },
                })
            )
        );

        // Auto-configure voices
        await this.autoConfigureVoices(projectId, characters, parsedData.characters);

        // Fetch updated characters with voice config
        const updatedCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        // Create scenes and panels
        let panelOrder = 0;
        let totalPanels = 0;

        for (let i = 0; i < parsedData.scenes.length; i++) {
            const sceneData = parsedData.scenes[i];
            const sceneEvidenceRefs = Array.isArray(sceneData.evidenceRefs)
                ? JSON.stringify(sceneData.evidenceRefs)
                : (typeof sceneData.evidenceRefs === "string" ? JSON.stringify([sceneData.evidenceRefs]) : null);

            const scene = await prisma.scene.create({
                data: {
                    storyId: story.id,
                    order: i,
                    name: sceneData.name || `场景 ${i + 1}`,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting,
                    evidenceRefs: sceneEvidenceRefs,
                    evidenceNote: sceneData.evidenceNote || null,
                    sceneReason: sceneData.sceneReason || null,
                },
            });

            for (const panelData of sceneData.panels) {
                const panelEvidenceRefs = Array.isArray(panelData.evidenceRefs)
                    ? JSON.stringify(panelData.evidenceRefs)
                    : (typeof panelData.evidenceRefs === "string" ? JSON.stringify([panelData.evidenceRefs]) : null);

                // Ensure dialogue and narration are mutually exclusive
                // If both exist, prefer dialogue (character speech takes precedence)
                const dialogue = panelData.dialogue || null;
                const narration = (!dialogue && panelData.narration && narrationPreference !== "none")
                    ? panelData.narration
                    : null;

                await prisma.panel.create({
                    data: {
                        projectId,
                        sceneId: scene.id,
                        order: panelOrder++,
                        action: panelData.action,
                        evidenceRefs: panelEvidenceRefs,
                        shotReason: panelData.shotReason || null,
                        emotion: panelData.emotion,
                        cameraType: panelData.cameraType,
                        // Video parameters - use defaults, AI Director will optimize later
                        cameraAngle: "eye-level",
                        rhythmTag: "normal",
                        dialogue,
                        narration,
                        videoDuration: 5,        // Default 5 seconds, AI Director will optimize
                        transitionType: "cut",   // Default cut, AI Director will optimize
                        cameraMotion: "static",  // Default static, AI Director will optimize

                        // Enhanced constraints from AI
                        charactersOnScreen: Array.isArray(panelData.charactersOnScreen)
                            ? JSON.stringify(panelData.charactersOnScreen)
                            : null,
                        characterConstraints: panelData.characterConstraints
                            ? JSON.stringify(panelData.characterConstraints)
                            : null,
                        promptConstraints: panelData.promptConstraints
                            ? JSON.stringify(panelData.promptConstraints)
                            : null,
                    },
                });
                totalPanels++;
            }
        }

        // Update project status
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "STORY_READY", comicMode },
        });

        // Return complete data
        const completeStory = await prisma.story.findUnique({
            where: { id: story.id },
            include: {
                scenes: {
                    orderBy: { order: "asc" },
                    include: {
                        panels: { orderBy: { order: "asc" } },
                    },
                },
            },
        });

        return {
            story: completeStory,
            characters: transformCharacters(updatedCharacters),
            sceneCount: parsedData.scenes.length,
            panelCount: totalPanels,
        };
    }

    /**
     * Auto-configure voices for characters
     */
    private static async autoConfigureVoices(
        projectId: string,
        dbCharacters: any[],
        parsedCharacters: ParsedCharacter[]
    ) {
        console.log(`[Story Service] Auto-configuring voices for ${dbCharacters.length} characters...`);
        const startTime = Date.now();

        // Build params for batch recommendation
        const voiceParams: VoiceRecommendParams[] = dbCharacters.map(char => {
            const parsedChar = parsedCharacters.find(
                (c) => c.name === char.name
            );
            return {
                name: char.name,
                gender: char.gender,
                ageRange: char.ageRange,
                personality: char.personality || parsedChar?.personality,
                description: `${char.appearance} ${char.clothing}`,
                role: char.storyRole,
            };
        });

        // Get batch recommendations (single AI call for all characters)
        try {
            const voiceRecommendations = await recommendVoicesBatch(voiceParams);

            // Update all characters with their voice configurations
            await Promise.all(
                dbCharacters.map(async (char) => {
                    const voice = voiceRecommendations[char.name];
                    if (voice) {
                        const voiceConfig = voiceIdToVoiceConfig(voice.voiceId);
                        await prisma.character.update({
                            where: { id: char.id },
                            data: {
                                voiceId: voice.voiceId,
                                voiceConfig: JSON.stringify(voiceConfig),
                            },
                        });
                        console.log(`[Story Service] Voice: ${char.name} → ${voice.voiceName} (${voice.reason})`);
                    }
                })
            );

            console.log(`[Story Service] Voice configuration completed in ${Date.now() - startTime}ms`);
        } catch (error) {
            console.error("[Story Service] Voice configuration failed:", error);
            // Don't fail the whole parsing if voice config fails
        }
    }
}
