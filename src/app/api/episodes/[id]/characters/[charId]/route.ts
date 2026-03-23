import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { transformCharacter } from "@/lib/characters/utils";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// PATCH /api/episodes/[id]/characters/[charId] - Update character details
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;
        const body = await request.json();

        const {
            name, description, appearance, clothing, colors, gender, ageRange,
            profession, storyRole, background,
            personality,
            voiceConfig
        } = body;

        // Prepare update data
        const updateData: {
            name?: string;
            description?: string | null;
            appearance?: string;
            clothing?: string;
            colors?: string;
            gender?: string | null;
            ageRange?: string | null;
            profession?: string | null;
            storyRole?: string | null;
            background?: string | null;
            personality?: string | null;
            voiceConfig?: string;
        } = {};
        if (name !== undefined) updateData.name = name;
        if (description !== undefined) updateData.description = description;
        if (appearance !== undefined) updateData.appearance = appearance;
        if (clothing !== undefined) updateData.clothing = clothing;
        if (colors !== undefined) updateData.colors = colors;
        if (gender !== undefined) updateData.gender = gender;
        if (ageRange !== undefined) updateData.ageRange = ageRange;
        if (profession !== undefined) updateData.profession = profession;
        if (storyRole !== undefined) updateData.storyRole = storyRole;
        if (background !== undefined) updateData.background = background;
        if (personality !== undefined) updateData.personality = personality;

        // Handle voice configuration
        if (voiceConfig !== undefined) {
            updateData.voiceConfig = JSON.stringify(voiceConfig);
        }

        const character = await prisma.character.update({
            where: { id: charId },
            data: updateData,
            include: {
                defaultForm: true,
            } as any,
        });

        return successResponse(transformCharacter(character));
    } catch (error) {
        return handleApiError(error, "update character");
    }
}

// GET /api/episodes/[id]/characters/[charId] - Get character details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const character = await prisma.character.findUnique({
            where: { id: charId },
            include: {
                defaultForm: true,
                forms: {
                    include: {
                        // referenceImages: true,
                    },
                    orderBy: [
                        // { isDefault: "desc" as const }, // Deprecated
                        { order: "asc" as const },
                        { name: "asc" as const },
                    ],
                },
            } as any,
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        return successResponse(transformCharacter(character));
    } catch (error) {
        return handleApiError(error, "fetch character");
    }
}
// DELETE /api/episodes/[id]/characters/[charId] - Delete character
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        // Check if character exists before attempting delete
        const character = await prisma.character.findUnique({
            where: { id: charId },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        await prisma.character.delete({
            where: { id: charId },
        });

        return successResponse({ success: true });
    } catch (error: any) {
        // Handle Prisma P2025 error (record not found for delete) as 404
        if (error?.code === 'P2025') {
            return notFoundResponse("Character");
        }
        return handleApiError(error, "delete character");
    }
}
