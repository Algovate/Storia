import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { voiceIdToVoiceConfig, transformCharacter } from "@/lib/characterUtils";

// PATCH /api/projects/[id]/characters/[charId] - Update character details
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { charId } = await params;
        const body = await request.json();

        const { 
            name, description, appearance, clothing, colors, gender, ageRange, 
            profession, storyRole, background,
            voiceId, voiceConfig 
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
            voiceId?: string;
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

        // Handle voice configuration (with backward compatibility)
        if (voiceConfig !== undefined) {
            // New format: voiceConfig object
            updateData.voiceConfig = JSON.stringify(voiceConfig);
            // Also update voiceId for backward compatibility if voiceId is in config
            if (voiceConfig?.voiceId) {
                updateData.voiceId = voiceConfig.voiceId;
            }
        } else if (voiceId !== undefined) {
            // Legacy format: convert voiceId to voiceConfig
            const config = voiceIdToVoiceConfig(voiceId);
            updateData.voiceId = voiceId;
            updateData.voiceConfig = JSON.stringify(config);
        }

        const character = await prisma.character.update({
            where: { id: charId },
            data: updateData,
            include: {
                referenceImage: true,
            },
        });

        return NextResponse.json(transformCharacter(character));
    } catch (error) {
        console.error("Error updating character:", error);
        return NextResponse.json(
            { error: "Failed to update character" },
            { status: 500 }
        );
    }
}

// GET /api/projects/[id]/characters/[charId] - Get character details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { charId } = await params;

        const character = await prisma.character.findUnique({
            where: { id: charId },
            include: {
                referenceImage: true,
            },
        });

        if (!character) {
            return NextResponse.json(
                { error: "Character not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(transformCharacter(character));
    } catch (error) {
        console.error("Error fetching character:", error);
        return NextResponse.json(
            { error: "Failed to fetch character" },
            { status: 500 }
        );
    }
}
