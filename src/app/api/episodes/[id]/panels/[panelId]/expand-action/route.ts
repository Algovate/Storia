import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import {
    handleApiError,
    successResponse,
    notFoundResponse
} from "@/lib/apiUtils";
import { expandPanelAction } from "@/lib/ai/storyEngine";

// POST /api/episodes/[id]/panels/[panelId]/expand-action
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { panelId } = await params;

        // 1. Fetch Panel with Scene Context
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                scene: true,
            }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // 2. Prepare Context
        // Parse charactersOnScreen if available
        let characters: string[] = [];
        try {
            if (panel.charactersOnScreen) {
                characters = JSON.parse(panel.charactersOnScreen);
            }
        } catch {
            characters = [];
        }

        const context = {
            characters,
            dialogue: panel.dialogue || undefined,
            setting: panel.scene?.setting || panel.scene?.description || undefined,
        };

        // 3. Call AI
        const expandedAction = await expandPanelAction(panel.action, context);

        // 4. Save to database
        await prisma.panel.update({
            where: { id: panelId },
            data: { action: expandedAction }
        });

        // 5. Return result
        return successResponse({
            action: expandedAction
        });

    } catch (error) {
        return handleApiError(error, "expand action");
    }
}
