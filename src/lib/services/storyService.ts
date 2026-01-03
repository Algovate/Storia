import prisma from "@/lib/db";
import { Prisma, Character } from "@prisma/client";
import { transformCharacters, voiceIdToVoiceConfig } from "@/lib/characterUtils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voiceRecommender";
import { ParsedStoryData, ParsedCharacter, ParsedScene } from "@/lib/types/story";

export class StoryService {
    /**
     * Save parsed story data to the database
     */
    static async saveParsedStory(
        projectId: string,
        rawText: string,
        parsedData: ParsedStoryData,
        narrationPreference: "auto" | "low" | "none" = "auto"
    ) {
        // Use a transaction to ensure all-or-nothing data persistance
        // Note: autoConfigureVoices stays outside because it involves external AI calls
        const { story, characters: savedCharacters, sceneCount, panelCount } = await prisma.$transaction(async (tx) => {
            // 1. Clear existing data
            await tx.story.deleteMany({ where: { projectId } });
            await tx.character.deleteMany({ where: { projectId } });
            await tx.panel.deleteMany({ where: { projectId } });

            // 2. Create story
            const story = await tx.story.create({
                data: { projectId, rawText },
            });

            // 3. Create characters
            const savedCharacters = await this.createCharacters(tx, projectId, parsedData.characters);

            // 4. Create scenes and panels
            const { sceneCount, panelCount } = await this.createScenesAndPanels(
                tx,
                story.id,
                projectId,
                parsedData.scenes,
                narrationPreference
            );

            // 5. Update project status
            await tx.project.update({
                where: { id: projectId },
                data: { status: "STORY_READY" },
            });

            return { story, characters: savedCharacters, sceneCount, panelCount };
        });

        // Auto-configure voices (post-transaction)
        await this.autoConfigureVoices(projectId, savedCharacters, parsedData.characters);

        // Fetch complete data to return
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

        // Re-fetch characters to get the updated voice configs
        const updatedCharacters = await prisma.character.findMany({
            where: { projectId },
            include: { referenceImage: true },
        });

        return {
            story: completeStory,
            characters: transformCharacters(updatedCharacters),
            sceneCount,
            panelCount,
        };
    }

    private static async createCharacters(
        tx: Prisma.TransactionClient,
        projectId: string,
        characters: ParsedCharacter[]
    ) {
        return Promise.all(
            characters.map((char, index) =>
                tx.character.create({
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
    }

    private static async createScenesAndPanels(
        tx: Prisma.TransactionClient,
        storyId: string,
        projectId: string,
        scenes: ParsedScene[],
        narrationPreference: "auto" | "low" | "none"
    ) {
        let panelOrder = 0;
        let totalPanels = 0;

        for (let i = 0; i < scenes.length; i++) {
            const sceneData = scenes[i];

            const scene = await tx.scene.create({
                data: {
                    storyId: storyId,
                    order: i,
                    name: sceneData.name || `场景 ${i + 1}`,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting,
                    evidenceRefs: this.serializeList(sceneData.evidenceRefs),
                    evidenceNote: sceneData.evidenceNote || null,
                    sceneReason: sceneData.sceneReason || null,
                },
            });

            for (const panelData of sceneData.panels) {
                // Ensure dialogue and narration are mutually exclusive
                const dialogue = panelData.dialogue || null;
                const narration = (!dialogue && panelData.narration && narrationPreference !== "none")
                    ? panelData.narration
                    : null;

                await tx.panel.create({
                    data: {
                        projectId,
                        sceneId: scene.id,
                        order: panelOrder++,
                        action: panelData.action,
                        evidenceRefs: this.serializeList(panelData.evidenceRefs),
                        shotReason: panelData.shotReason || null,
                        emotion: panelData.emotion,
                        cameraType: panelData.cameraType,
                        cameraAngle: "eye-level",
                        rhythmTag: "normal",
                        dialogue,
                        narration,
                        videoDuration: 5,
                        transitionType: "cut",
                        cameraMotion: "static",
                        charactersOnScreen: this.serializeList(panelData.charactersOnScreen),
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

        return { sceneCount: scenes.length, panelCount: totalPanels };
    }

    /**
     * Helper to serialize string arrays or single strings into JSON
     */
    private static serializeList<T>(data: T | T[] | undefined | null): string | null {
        if (!data) return null;
        return Array.isArray(data)
            ? JSON.stringify(data)
            : (typeof data === "string" ? JSON.stringify([data]) : null);
    }

    /**
     * Auto-configure voices for characters
     */
    private static async autoConfigureVoices(
        projectId: string,
        dbCharacters: Character[],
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
