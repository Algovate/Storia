import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { z } from "zod";

const snapshotSchema = z.object({
    characterId: z.string().min(1),
    knowledgeState: z.record(z.any()).optional().nullable(),
    relationships: z.array(z.record(z.any())).optional().nullable(),
    emotionalState: z.string().max(200).optional().nullable(),
    physicalState: z.string().max(500).optional().nullable(),
});

const bulkSnapshotSchema = z.object({
    snapshots: z.array(snapshotSchema),
});

// GET /api/episodes/[id]/character-snapshots - Get all character snapshots for a episode
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true, episodeNumber: true },
        });
        if (!episode) {
            return errorResponse("Episode not found", 404);
        }

        const snapshots = await prisma.characterStateSnapshot.findMany({
            where: { episodeId },
            orderBy: { createdAt: "asc" },
        });

        // Enrich with character info
        const characterIds = snapshots.map(s => s.characterId);
        const characters = await prisma.character.findMany({
            where: { id: { in: characterIds } },
            select: { id: true, name: true },
        });
        const charMap = new Map(characters.map(c => [c.id, c]));

        const enrichedSnapshots = snapshots.map(snap => ({
            ...snap,
            character: charMap.get(snap.characterId) || null,
        }));

        return successResponse(enrichedSnapshots);
    } catch (error) {
        return handleApiError(error, "fetch character snapshots");
    }
}

// POST /api/episodes/[id]/character-snapshots - Create/update snapshots for characters
// Uses conditional async execution: ≤10 snapshots = sync, >10 = async task
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true, episodeNumber: true },
        });
        if (!episode) {
            return errorResponse("Episode not found", 404);
        }

        const body = await request.json();
        const { snapshots } = bulkSnapshotSchema.parse(body);

        // Conditional execution based on snapshot count
        const ASYNC_THRESHOLD = 10;

        if (snapshots.length <= ASYNC_THRESHOLD) {
            // Small batch: execute synchronously for immediate response
            const results = await prisma.$transaction(async (tx) => {
                const created = [];
                for (const snap of snapshots) {
                    // Check if character exists in this episode
                    const character = await tx.character.findFirst({
                        where: { id: snap.characterId, episodeId },
                    });
                    if (!character) {
                        continue; // Skip invalid characters
                    }

                    const upserted = await tx.characterStateSnapshot.upsert({
                        where: {
                            characterId_episodeId: {
                                characterId: snap.characterId,
                                episodeId,
                            },
                        },
                        create: {
                            characterId: snap.characterId,
                            episodeId,
                            episodeOrder: episode.episodeNumber ?? 1,
                            knowledgeState: snap.knowledgeState ? JSON.stringify(snap.knowledgeState) : null,
                            relationships: snap.relationships ? JSON.stringify(snap.relationships) : null,
                            emotionalState: snap.emotionalState,
                            physicalState: snap.physicalState,
                        },
                        update: {
                            knowledgeState: snap.knowledgeState ? JSON.stringify(snap.knowledgeState) : null,
                            relationships: snap.relationships ? JSON.stringify(snap.relationships) : null,
                            emotionalState: snap.emotionalState,
                            physicalState: snap.physicalState,
                        },
                    });
                    created.push(upserted);
                }
                return created;
            });

            return successResponse({ updated: results.length, snapshots: results }, 201);
        } else {
            // Large batch: create async task
            const task = await prisma.asyncTask.create({
                data: {
                    episodeId,
                    type: AsyncTaskType.CHARACTER_SNAPSHOT_BULK,
                    status: "PENDING",
                    metadata: JSON.stringify({ snapshots }),
                }
            });

            return successResponse({
                taskId: task.id,
                message: `批量角色快照任务已排队（${snapshots.length} 个快照）`
            }, 202);
        }
    } catch (error) {
        return handleApiError(error, "create character snapshots");
    }
}
