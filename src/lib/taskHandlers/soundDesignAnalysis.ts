import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import {
    createDefaultSoundDesignSpec,
    parseSoundDesignSpec,
    serializeSoundDesignSpec,
} from "@/lib/audio/soundDesign";
import { parseVoiceConfig } from "@/lib/characters/utils";
import type { Character, SoundDesignSpec } from "@/types/episode";

interface SoundDesignAnalysisMetadata {
    panelIds?: string[];
    result?: {
        analyzed: number;
        results: Array<{
            panelId: string;
            order: number;
        }>;
    };
}

/**
 * Handle Sound Design Analysis Task
 * Analyzes panels and generates sound design suggestions in batch
 */
export async function handleSoundDesignAnalysisTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // Mark as running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as SoundDesignAnalysisMetadata;
        const { panelIds } = metadata;

        // Get episode with characters and scenes
        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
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

        if (!episode) {
            throw new Error("Episode not found");
        }

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 20 }
        });
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 20
        });

        // Determine which panels to analyze
        let targetPanels = episode.panels;
        if (panelIds && panelIds.length > 0) {
            targetPanels = targetPanels.filter((p) => panelIds.includes(p.id));
        }

        if (targetPanels.length === 0) {
            throw new Error("No panels found to analyze");
        }

        // Helper: Extract character from dialogue
        const extractCharacterFromDialogue = (dialogue: string | null): Character | null => {
            if (!dialogue) return null;

            const match = dialogue.match(/^([^:：]+)[:：]/);
            if (!match) return null;

            const speakerName = match[1].trim();
            const prismaCharacter = episode.characters.find((c) => c.name === speakerName);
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

        // Analyze each panel with progress tracking
        const results = [];
        const totalPanels = targetPanels.length;
        let processedCount = 0;

        for (const panel of targetPanels) {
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
                (episode.styleDetail || null) as string | null,
                (episode.stylePreset || null) as string | null
            );

            const mergedSpec = mergeSoundDesignSpecs(existingSpec, newSpec);

            // Update panel with new spec
            const serialized = serializeSoundDesignSpec(mergedSpec);
            await prisma.panel.update({
                where: { id: panel.id },
                data: { soundDesignSpec: serialized },
            });

            results.push({
                panelId: panel.id,
                order: panel.order,
            });

            processedCount++;

            // Update progress incrementally
            const currentProgress = 20 + Math.floor((processedCount / totalPanels) * 70);
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: { progress: currentProgress }
            });
            emitTaskUpdate({
                taskId: task.id,
                episodeId: task.episodeId,
                status: "RUNNING",
                progress: currentProgress
            });
        }

        const result: SoundDesignAnalysisMetadata = {
            ...metadata,
            result: {
                analyzed: results.length,
                results,
            }
        };

        // Mark as succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(result),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: result
        });

        console.log(`[SoundDesignAnalysis] Completed for episode ${task.episodeId}: ${results.length} panels analyzed`);

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[SoundDesignAnalysis] Failed for task ${task.id}:`, error);
        const errorMessage = error instanceof Error ? error.message : String(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
