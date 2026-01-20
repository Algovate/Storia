import prisma from "@/lib/infra/db";
import type { SplitScenesOptions } from "./sceneSegmentation";
import type { AnalyzedCharacter } from "./types";
import type { ScriptBeat } from "@/types/script";
import type { RepresentationType } from "@/lib/style/profiles";

/**
 * Episode configuration for scene splitting
 */
export interface EpisodeSceneConfig {
    targetDuration?: number | null;
    representationType?: RepresentationType | null;
}

/**
 * Fetch episode configuration needed for scene splitting
 * 
 * @param episodeId - The episode ID
 * @returns Episode configuration (targetDuration, representationType)
 * @throws Error if episode not found
 */
export async function getEpisodeSceneConfig(
    episodeId: string
): Promise<EpisodeSceneConfig> {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: {
            targetDuration: true,
            representationType: true,
        },
    });

    if (!episode) {
        throw new Error("Episode not found");
    }

    return {
        targetDuration: episode.targetDuration || undefined,
        representationType: episode.representationType || undefined,
    };
}

/**
 * Build SplitScenesOptions from episode configuration and provided data
 * Ensures consistent parameter passing between CLI and UI
 * 
 * @param config - Episode configuration
 * @param characters - Optional analyzed characters
 * @param scriptBeats - Optional script beats
 * @returns SplitScenesOptions object
 */
export function buildSplitScenesOptions(
    config: EpisodeSceneConfig,
    characters?: AnalyzedCharacter[],
    scriptBeats?: ScriptBeat[]
): SplitScenesOptions {
    return {
        characters: characters,
        scriptBeats: scriptBeats,
        targetDuration: config.targetDuration || undefined,
        representationType: config.representationType || undefined,
    };
}
