import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getSceneLocationSetting, getSceneLocationName } from "@/lib/scene/utils";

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
                        scenes: {
                            include: {
                                episodeLocation: true
                            }
                        }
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
            // Use episodeLocation.setting instead of scene.setting
            const setting = getSceneLocationSetting(scene);
            if (setting) {
                const trimmed = setting.trim();
                if (trimmed) {
                    uniqueSettings.add(trimmed);
                    const list = settingToScenes.get(trimmed) || [];
                    list.push(scene.id);
                    settingToScenes.set(trimmed, list);
                }
            }
        }

        // 2. Fetch existing locations and series locations to avoid duplicates and enable matching
        const existingLocations = await prisma.episodeLocation.findMany({
            where: { episodeId },
        });
        const existingSettingNames = new Set(existingLocations.map(l => l.setting || l.name));



        let seriesLocations: Array<{ id: string; name: string; setting?: string | null }> = [];
        if (episode?.seriesId) {
            seriesLocations = await prisma.seriesLocation.findMany({
                where: { seriesId: episode.seriesId },
                select: { id: true, name: true, setting: true }
            });
        }

        // Helper function for fuzzy matching (similar to StoryService.findBestMatch)
        const findBestLocationMatch = (setting: string, candidates: Array<{ id: string; name: string; setting?: string | null }>): { id: string; name: string } | null => {
            if (!setting || !candidates.length) return null;

            const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '');
            const target = normalize(setting);

            let bestMatch: { id: string; name: string } | null = null;
            let minDistance = Infinity;
            const maxDistance = Math.max(2, Math.floor(target.length / 3));

            // Levenshtein distance helper
            const levenshteinDistance = (a: string, b: string): number => {
                const matrix: number[][] = [];
                for (let i = 0; i <= b.length; i++) {
                    matrix[i] = [i];
                }
                for (let j = 0; j <= a.length; j++) {
                    matrix[0][j] = j;
                }
                for (let i = 1; i <= b.length; i++) {
                    for (let j = 1; j <= a.length; j++) {
                        if (b[i - 1] === a[j - 1]) {
                            matrix[i][j] = matrix[i - 1][j - 1];
                        } else {
                            matrix[i][j] = Math.min(
                                matrix[i - 1][j - 1] + 1,
                                matrix[i][j - 1] + 1,
                                matrix[i - 1][j] + 1
                            );
                        }
                    }
                }
                return matrix[b.length][a.length];
            };

            for (const candidate of candidates) {
                const candidateText = candidate.setting || candidate.name;
                const normalizedCandidate = normalize(candidateText);

                // Check substring inclusion first
                if (normalizedCandidate.includes(target) || target.includes(normalizedCandidate)) {
                    if (Math.abs(normalizedCandidate.length - target.length) <= 3) {
                        return { id: candidate.id, name: candidate.name };
                    }
                }

                const dist = levenshteinDistance(target, normalizedCandidate);
                if (dist < minDistance && dist <= maxDistance) {
                    minDistance = dist;
                    bestMatch = { id: candidate.id, name: candidate.name };
                }
            }

            return bestMatch;
        };

        let createdCount = 0;
        let updatedSceneCount = 0;
        let matchedSeriesCount = 0;

        // 3. Create missing locations with series matching
        for (const setting of uniqueSettings) {
            // Check exact match first
            if (existingSettingNames.has(setting)) continue;

            // Try to match with existing episode locations (fuzzy)
            const existingMatch = findBestLocationMatch(
                setting,
                existingLocations.map(loc => ({ id: loc.id, name: loc.name, setting: loc.setting }))
            );
            if (existingMatch) {
                // Link scenes to existing location
                const sceneIds = settingToScenes.get(setting) || [];
                if (sceneIds.length > 0) {
                    await prisma.scene.updateMany({
                        where: { id: { in: sceneIds } },
                        data: { episodeLocationId: existingMatch.id }
                    });
                    updatedSceneCount += sceneIds.length;
                }
                continue;
            }

            // Try to match with series locations
            const seriesMatch = findBestLocationMatch(
                setting,
                seriesLocations
            );

            // Check if there is a SeriesLocation match (optional, but good for consistency)
            // For simplicity in this backfill script, we might skip complex fuzzy matching 
            // and just create local resources. The StoryService logic handles it better during parse.
            // But we can try a simple exact match against Series if we want.

            // Create EpisodeLocation
            const newLoc = await prisma.episodeLocation.create({
                data: {
                    episodeId,
                    name: seriesMatch ? seriesMatch.name : setting,
                    setting: setting,
                    description: seriesMatch
                        ? `Extracted from scene setting: ${setting} (matched to series location: ${seriesMatch.name})`
                        : `Extracted from scene setting: ${setting}`,
                    seriesLocationId: seriesMatch ? seriesMatch.id : null,
                }
            });

            createdCount++;
            if (seriesMatch) matchedSeriesCount++;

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
            matchedSeriesLocations: matchedSeriesCount,
            totalUniqueSettings: uniqueSettings.size
        });

    } catch (error) {
        return handleApiError(error, "scan locations");
    }
}
