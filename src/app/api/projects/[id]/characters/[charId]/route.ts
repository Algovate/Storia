import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// PATCH /api/projects/[id]/characters/[charId] - Update character details
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { charId } = await params;
        const body = await request.json();

        const { name, description, appearance, clothing, colors, voiceId } = body;

        const character = await prisma.character.update({
            where: { id: charId },
            data: {
                ...(name !== undefined && { name }),
                ...(description !== undefined && { description }),
                ...(appearance !== undefined && { appearance }),
                ...(clothing !== undefined && { clothing }),
                ...(colors !== undefined && { colors }),
                ...(voiceId !== undefined && { voiceId }),
            },
            include: {
                referenceImage: true,
            },
        });

        return NextResponse.json(character);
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

        return NextResponse.json(character);
    } catch (error) {
        console.error("Error fetching character:", error);
        return NextResponse.json(
            { error: "Failed to fetch character" },
            { status: 500 }
        );
    }
}
