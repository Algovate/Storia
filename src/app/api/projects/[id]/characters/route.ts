import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { transformCharacter } from "@/lib/characterUtils";
import { handleApiError, successResponse, getRouteParams } from "@/lib/apiUtils";

// POST /api/projects/[id]/characters - Create a new character
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await getRouteParams(params);
        const body = await request.json();
        const { name = "新角色", description = "" } = body;

        const character = await prisma.character.create({
            data: {
                projectId,
                name,
                description,
                gender: "unknown",
                ageRange: "unknown",
                storyRole: "SUPPORTING", // Default to supporting role
                isMain: false,
                appearance: "",
                clothing: "",
                colors: "",
                personality: "",
                // Don't create referenceImage yet, it requires imageUrl. 
                // It will be created when generation happens.
            },
            include: {
                referenceImage: true,
            },
        });

        return successResponse(transformCharacter(character));
    } catch (error) {
        return handleApiError(error, "create character");
    }
}
