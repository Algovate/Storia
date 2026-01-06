import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/apiUtils";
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

// GET /api/projects/[id]/character-snapshots - Get all character snapshots for a project
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: projectId } = await params;
    try {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: { id: true, episodeNumber: true },
        });
        if (!project) {
            return errorResponse("Project not found", 404);
        }

        const snapshots = await prisma.characterStateSnapshot.findMany({
            where: { projectId },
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

// POST /api/projects/[id]/character-snapshots - Create/update snapshots for characters
// Uses conditional async execution: ≤10 snapshots = sync, >10 = async task
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: projectId } = await params;
    try {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: { id: true, episodeNumber: true },
        });
        if (!project) {
            return errorResponse("Project not found", 404);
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
                    // Check if character exists in this project
                    const character = await tx.character.findFirst({
                        where: { id: snap.characterId, projectId },
                    });
                    if (!character) {
                        continue; // Skip invalid characters
                    }

                    const upserted = await tx.characterStateSnapshot.upsert({
                        where: {
                            characterId_projectId: {
                                characterId: snap.characterId,
                                projectId,
                            },
                        },
                        create: {
                            characterId: snap.characterId,
                            projectId,
                            episodeOrder: project.episodeNumber ?? 1,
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
                    projectId,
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
