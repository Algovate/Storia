import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/apiUtils";
import {
    validatePanelForManualApproval,
    buildManualApprovalMessage,
    updateProjectStatusFromPanels,
} from "@/lib/panelUtils";

// POST /api/projects/[id]/panels/[panelId]/approve - Manually approve a panel
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);

        // Find the panel
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, projectId },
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

        // Update project status based on all panels
        await updateProjectStatusFromPanels(projectId);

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

