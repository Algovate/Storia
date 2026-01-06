import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";

// GET /api/characters/[id]/state-history - Get character state history across episodes
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: characterId } = await params;
    try {
        const character = await prisma.character.findUnique({
            where: { id: characterId },
            select: {
                id: true,
                name: true,
                episodeId: true,
                episode: {
                    select: {
                        seriesId: true,
                    }
                }
            },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Get all snapshots for this character across all episodes
        const snapshots = await prisma.characterStateSnapshot.findMany({
            where: { characterId },
            orderBy: { episodeOrder: "asc" },
        });

        // Enrich with episode info
        const episodeIds = [...new Set(snapshots.map(s => s.episodeId))];
        const projects = await prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: {
                id: true,
                name: true,
                episodeNumber: true,
                seasonNumber: true,
            },
        });
        const projectMap = new Map(projects.map(p => [p.id, p]));

        const enrichedSnapshots = snapshots.map(snap => ({
            ...snap,
            // Parse JSON fields
            knowledgeState: snap.knowledgeState ? JSON.parse(snap.knowledgeState) : null,
            relationships: snap.relationships ? JSON.parse(snap.relationships) : null,
            project: projectMap.get(snap.episodeId) || null, // Keeping key 'project' for API compatibility
        }));

        return successResponse({
            character: {
                id: character.id,
                name: character.name,
            },
            history: enrichedSnapshots,
        });
    } catch (error) {
        return handleApiError(error, "fetch character state history");
    }
}
