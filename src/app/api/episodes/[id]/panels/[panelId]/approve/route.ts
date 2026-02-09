import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import {
    validatePanelForManualApproval,
    buildManualApprovalMessage,
} from "@/lib/panels/utils";
import { updateEpisodeStatusFromPanels } from "@/lib/panels/serverUtils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/panels/[panelId]/approve - Manually approve a panel
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Find the panel
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Validate panel can be approved
        const validationError = validatePanelForManualApproval(panel);
        if (validationError) {
            return badRequestResponse(validationError);
        }

        // Update panel status to APPROVED with manual approval note
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                status: "APPROVED",
                errorMessage: buildManualApprovalMessage(panel.errorMessage),
            },
        });

        // Update episode status based on all panels
        await updateEpisodeStatusFromPanels(episodeId);

        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        return successResponse({
            panel: updatedPanel,
            message: "Panel manually approved successfully",
        });
    } catch (error) {
        return handleApiError(error, "approve panel");
    }
}
