import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/apiUtils";

// POST /api/episodes/[id]/locations/scan
// Scan existing scenes and generate EpisodeLocation records for unique settings
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                story: {
                    include: {
                        scenes: true
                    }
                }
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        if (!episode.story) {
            return successResponse({
                message: "No story found for this episode",
                createdLocations: 0,
                updatedScenes: 0,
                totalUniqueSettings: 0
            });
        }

        // 1. Identify unique settings from scenes
        const uniqueSettings = new Set<string>();
        const settingToScenes = new Map<string, string[]>(); // setting -> sceneIds[]

        for (const scene of episode.story.scenes) {
            if (scene.setting) {
                const setting = scene.setting.trim();
                if (setting) {
                    uniqueSettings.add(setting);
                    const list = settingToScenes.get(setting) || [];
                    list.push(scene.id);
                    settingToScenes.set(setting, list);
                }
            }
        }

        // 2. Fetch existing locations to avoid duplicates
        const existingLocations = await prisma.episodeLocation.findMany({
            where: { episodeId },
        });
        const existingSettingNames = new Set(existingLocations.map(l => l.setting || l.name));

        let createdCount = 0;
        let updatedSceneCount = 0;

        // 3. Create missing locations
        for (const setting of uniqueSettings) {
            if (existingSettingNames.has(setting)) continue;

            // Check if there is a SeriesLocation match (optional, but good for consistency)
            // For simplicity in this backfill script, we might skip complex fuzzy matching 
            // and just create local resources. The StoryService logic handles it better during parse.
            // But we can try a simple exact match against Series if we want.

            // Create EpisodeLocation
            const newLoc = await prisma.episodeLocation.create({
                data: {
                    episodeId,
                    name: setting,
                    setting: setting,
                    description: `Extracted from scene setting: ${setting}`,
                    // We leave seriesLocationId null for now in this simple scan
                }
            });

            createdCount++;

            // 4. Update linked scenes
            const sceneIds = settingToScenes.get(setting) || [];
            if (sceneIds.length > 0) {
                await prisma.scene.updateMany({
                    where: { id: { in: sceneIds } },
                    data: { episodeLocationId: newLoc.id }
                });
                updatedSceneCount += sceneIds.length;
            }
        }

        return successResponse({
            message: "Location scan completed",
            createdLocations: createdCount,
            updatedScenes: updatedSceneCount,
            totalUniqueSettings: uniqueSettings.size
        });

    } catch (error) {
        return handleApiError(error, "scan locations");
    }
}
