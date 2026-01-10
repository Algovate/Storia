import prisma from "@/lib/db";
import { Prisma, Character, SeriesCharacter, SeriesLocation } from "@prisma/client";
import { transformCharacters, voiceIdToVoiceConfig } from "@/lib/characters/utils";
import { recommendVoicesBatch, VoiceRecommendParams } from "@/lib/voice/recommender";
import { ParsedStoryData, ParsedCharacter, ParsedScene, EvidenceRef } from "@/lib/types/story";
import { SeriesService } from "@/lib/services/seriesService";
import type { ScriptResult } from "@/types/script";

export class StoryService {
    /**
     * Save parsed story data to the database
     */
    static async saveParsedStory(
        episodeId: string,
        rawText: string,
        parsedData: ParsedStoryData,
        narrationPreference: "auto" | "low" | "none" = "auto",
        script?: ScriptResult
    ) {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { seriesId: true },
        });
        const seriesCharacterMap = await SeriesService.getSeriesCharacterMap(episode?.seriesId);
        const seriesLocationMap = await SeriesService.getSeriesLocationMap(episode?.seriesId);
        const existingCharacters = await prisma.character.findMany({
            where: { episodeId },
        });

        // Use a transaction to ensure all-or-nothing data persistance
        // Note: autoConfigureVoices stays outside because it involves external AI calls
        const { story, characters: savedCharacters, sceneCount, panelCount } = await prisma.$transaction(async (tx) => {
            // 1. Clear existing data
            await tx.story.deleteMany({ where: { episodeId } });
            await tx.panel.deleteMany({ where: { episodeId } });

            // 2. Create story
            const storyData: Parameters<typeof tx.story.create>[0]["data"] = {
                episodeId,
                rawText,
                scriptText: script?.scriptText || null,
                scriptBeats: script?.beats ? JSON.stringify(script.beats) : null,
                scriptDetailLevel: script?.detailLevel || null,
            };
            const story = await tx.story.create({
                data: storyData,
            });

            // 3. Create characters
            const savedCharacters = await this.createCharacters(
                tx,
                episodeId,
                parsedData.characters,
                seriesCharacterMap,
                existingCharacters
            );

            // 4. Create scenes and panels
            const { sceneCount, panelCount } = await this.createScenesAndPanels(
                tx,
                story.id,
                episodeId,
                parsedData.scenes,
                seriesLocationMap,
                narrationPreference
            );

            // 5. Update episode status
            await tx.episode.update({
                where: { id: episodeId },
                data: { status: "STORY_READY" },
            });

            return { story, characters: savedCharacters, sceneCount, panelCount };
        });

        // Auto-configure voices (post-transaction)
        await this.autoConfigureVoices(episodeId, savedCharacters, parsedData.characters);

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
            where: { episodeId },
            include: { referenceImages: true },
        });

        // Detect new characters/scenes (not bound to series) for potential promotion
        const newCharacters = episode?.seriesId
            ? updatedCharacters.filter(c => !c.seriesCharacterId).map(c => ({
                id: c.id,
                name: c.name,
                description: c.description,
                appearance: c.appearance,
            }))
            : [];

        const newScenes = episode?.seriesId && completeStory
            ? completeStory.scenes.filter(s => !s.seriesLocationId).map(s => ({
                id: s.id,
                name: s.name,
                setting: s.setting,
                description: s.description,
            }))
            : [];

        return {
            story: completeStory,
            characters: transformCharacters(updatedCharacters),
            sceneCount,
            panelCount,
            // New: assets that can be promoted to series
            newCharacters,
            newScenes,
        };
    }

    private static async createCharacters(
        tx: Prisma.TransactionClient,
        episodeId: string,
        characters: ParsedCharacter[],
        seriesCharacterMap: Map<string, SeriesCharacter>,
        existingCharacters: Character[]
    ) {
        const existingMap = new Map(existingCharacters.map((c) => [c.name, c]));
        const retainedIds: string[] = [];

        const saved = await Promise.all(
            characters.map((char, index) => {
                // Priority: AI-provided seriesCharacterRef > name match
                const seriesCharacter = char.seriesCharacterRef
                    ? seriesCharacterMap.get(char.seriesCharacterRef)
                    : seriesCharacterMap.get(char.name);

                if (char.seriesCharacterRef && seriesCharacter) {
                    console.log(`[StoryService] Binding character "${char.name}" to series character "${char.seriesCharacterRef}"`);
                }

                const existing = existingMap.get(char.name);
                const colors =
                    Array.isArray(char.colors)
                        ? char.colors.join(", ")
                        : (char.colors || existing?.colors || seriesCharacter?.colors || "");

                const data = {
                    episodeId,
                    name: char.name,
                    description: char.description || existing?.description || seriesCharacter?.description || null,
                    appearance: char.appearance || existing?.appearance || seriesCharacter?.appearance || "",
                    clothing: char.clothing || existing?.clothing || seriesCharacter?.clothing || "",
                    colors,
                    isMain: index === 0,
                    gender: char.gender || existing?.gender || seriesCharacter?.gender || null,
                    ageRange: char.ageRange || existing?.ageRange || seriesCharacter?.ageRange || null,
                    profession: char.profession || existing?.profession || seriesCharacter?.profession || null,
                    storyRole: char.storyRole || existing?.storyRole || seriesCharacter?.storyRole || null,
                    personality: char.personality || existing?.personality || seriesCharacter?.personality || null,
                    background: existing?.background || seriesCharacter?.background || null,
                    voiceConfig: existing?.voiceConfig || seriesCharacter?.voiceConfig || null,
                    seriesCharacterId: seriesCharacter?.id || existing?.seriesCharacterId || null,
                };

                if (existing) {
                    retainedIds.push(existing.id);
                    return tx.character.update({
                        where: { id: existing.id },
                        data,
                    });
                }

                return tx.character.create({ data });
            })
        );

        const idsToRemove = existingCharacters
            .filter((c) => !retainedIds.includes(c.id))
            .map((c) => c.id);

        if (idsToRemove.length > 0) {
            await tx.character.deleteMany({
                where: { id: { in: idsToRemove } },
            });
        }

        return saved;
    }

    private static async createScenesAndPanels(
        tx: Prisma.TransactionClient,
        storyId: string,
        episodeId: string,
        scenes: ParsedScene[],
        seriesLocationMap: Map<string, SeriesLocation>,
        narrationPreference: "auto" | "low" | "none"
    ) {
        let panelOrder = 0;
        let totalPanels = 0;

        for (let i = 0; i < scenes.length; i++) {
            const sceneData = scenes[i];

            // Priority: AI-provided seriesLocationRef > seriesLocationName
            const locationKey = sceneData.seriesLocationRef || sceneData.seriesLocationName;
            const seriesLocation = locationKey
                ? seriesLocationMap.get(locationKey)
                : undefined;

            if (sceneData.seriesLocationRef && seriesLocation) {
                console.log(`[StoryService] Binding scene "${sceneData.name}" to series location "${sceneData.seriesLocationRef}"`);
            }

            const scene = await tx.scene.create({
                data: {
                    storyId: storyId,
                    order: i,
                    name: sceneData.name || `场景 ${i + 1}`,
                    description: sceneData.description,
                    mood: sceneData.mood,
                    setting: sceneData.setting || seriesLocation?.setting,
                    seriesLocationId: seriesLocation?.id,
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
                        episodeId,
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
                        targetVideoDuration: 5,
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
     * Helper to serialize string arrays, Evidence arrays, or single strings into JSON
     */
    private static serializeList(data: string | string[] | EvidenceRef[] | undefined | null): string | null {
        if (!data) return null;
        return Array.isArray(data)
            ? JSON.stringify(data)
            : (typeof data === "string" ? JSON.stringify([data]) : null);
    }

    /**
     * Auto-configure voices for characters
     */
    private static async autoConfigureVoices(
        episodeId: string,
        dbCharacters: Character[],
        parsedCharacters: ParsedCharacter[]
    ) {
        console.log(`[Story Service] Auto-configuring voices for ${dbCharacters.length} characters...`);
        const startTime = Date.now();

        const charactersNeedingVoice = dbCharacters.filter((char) => !char.voiceConfig);
        if (charactersNeedingVoice.length === 0) {
            console.log("[Story Service] Voice configuration skipped - all characters already configured.");
            return;
        }

        // Build params for batch recommendation
        const voiceParams: VoiceRecommendParams[] = charactersNeedingVoice.map(char => {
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
                charactersNeedingVoice.map(async (char) => {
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
