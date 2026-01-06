import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";
import {
    createDefaultSoundDesignSpec,
    parseSoundDesignSpec,
    serializeSoundDesignSpec,
} from "@/lib/soundDesign";
import { parseVoiceConfig } from "@/lib/characterUtils";
import type { Character, SoundDesignSpec } from "@/types/episode";
import { z } from "zod";

const analyzeSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
});

// POST /api/episodes/[id]/sound-design/analyze
// Analyzes panel(s) and generates sound design suggestions
// Uses conditional async execution: ≤20 panels = sync, >20 = async task
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { panelId, panelIds } = analyzeSchema.parse(body);

        // Get project with characters and scenes
        const project = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: true,
                panels: {
                    include: {
                        scene: true,
                    },
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!project) {
            return badRequestResponse("Episode not found");
        }

        // Determine which panels to analyze
        let targetPanels = project.panels;
        if (panelId) {
            targetPanels = targetPanels.filter((p) => p.id === panelId);
        } else if (panelIds && panelIds.length > 0) {
            targetPanels = targetPanels.filter((p) => panelIds.includes(p.id));
        }

        if (targetPanels.length === 0) {
            return badRequestResponse("No panels found to analyze");
        }

        // Conditional execution based on panel count
        const ASYNC_THRESHOLD = 20;

        if (targetPanels.length <= ASYNC_THRESHOLD) {
            // Small batch: execute synchronously

            // Helper: Extract character from dialogue
            const extractCharacterFromDialogue = (dialogue: string | null): Character | null => {
                if (!dialogue) return null;

                const match = dialogue.match(/^([^:：]+)[:：]/);
                if (!match) return null;

                const speakerName = match[1].trim();
                const prismaCharacter = project.characters.find((c) => c.name === speakerName);
                if (!prismaCharacter) return null;

                // Transform Prisma character to Character type (parse voiceConfig)
                return {
                    ...prismaCharacter,
                    voiceConfig: parseVoiceConfig(prismaCharacter.voiceConfig, prismaCharacter.voiceId),
                };
            };

            // Helper: Merge sound design specs (preserve manual edits)
            const mergeSoundDesignSpecs = (
                existing: SoundDesignSpec | null,
                suggested: SoundDesignSpec
            ): SoundDesignSpec => {
                // Merge sound effects: keep existing, add new suggestions that don't conflict
                const existingEffectTypes = new Set(existing?.soundEffects?.map(e => e.type) || []);
                const newEffects = suggested.soundEffects?.filter(
                    (effect) => !existingEffectTypes.has(effect.type)
                ) || [];

                return {
                    ...suggested,
                    // Preserve existing voiceLine if manually set
                    voiceLine: existing?.voiceLine || suggested.voiceLine,
                    // Preserve existing narration if manually set
                    narration: existing?.narration || suggested.narration,
                    // Merge sound effects
                    soundEffects: [
                        ...(existing?.soundEffects || []),
                        ...newEffects,
                    ],
                    // Use existing BGM if set, otherwise use inferred
                    bgm: existing?.bgm || suggested.bgm,
                };
            };

            // Analyze each panel synchronously
            const results = await Promise.all(
                targetPanels.map(async (panel) => {
                    const character = extractCharacterFromDialogue(panel.dialogue);
                    const existingSpec = parseSoundDesignSpec(panel.soundDesignSpec);

                    const newSpec = createDefaultSoundDesignSpec(
                        {
                            action: panel.action,
                            emotion: panel.emotion,
                            actionSemantic: panel.actionSemantic,
                            videoDuration: panel.videoDuration || 5.0,
                            order: panel.order,
                            narration: panel.narration,
                            dialogue: panel.dialogue,
                        },
                        character || undefined,
                        panel.scene?.mood || undefined,
                        (project as any).styleDetail || null,
                        (project as any).stylePreset || null
                    );

                    const mergedSpec = mergeSoundDesignSpecs(existingSpec, newSpec);

                    // Update panel with new spec
                    const serialized = serializeSoundDesignSpec(mergedSpec);
                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { soundDesignSpec: serialized },
                    });

                    return {
                        panelId: panel.id,
                        order: panel.order,
                        soundDesignSpec: mergedSpec,
                    };
                })
            );

            return successResponse({
                analyzed: results.length,
                results,
            });

        } else {
            // Large batch: create async task
            const panelIds = targetPanels.map(p => p.id);

            const task = await prisma.asyncTask.create({
                data: {
                    episodeId,
                    type: AsyncTaskType.SOUND_DESIGN_ANALYSIS,
                    status: "PENDING",
                    metadata: JSON.stringify({ panelIds }),
                }
            });

            return successResponse({
                taskId: task.id,
                message: `音效分析任务已排队（${targetPanels.length} 个分镜）`
            }, 202);
        }
    } catch (error) {
        return handleApiError(error, "analyze sound design");
    }
}
