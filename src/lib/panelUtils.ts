/**
 * Panel utility functions for common panel operations
 */

import prisma from "./db";
import type { Panel } from "@prisma/client";

/**
 * Check if a panel has any image (imageUrl, cleanImageUrl, or comicImageUrl)
 */
export function panelHasImage(panel: {
    imageUrl?: string | null;
    cleanImageUrl?: string | null;
    comicImageUrl?: string | null;
}): boolean {
    return !!(panel.imageUrl || panel.cleanImageUrl || panel.comicImageUrl);
}

/**
 * Update project status based on panel approval status
 * Sets project to DONE if all panels are APPROVED, otherwise VERIFYING
 */
export async function updateProjectStatusFromPanels(projectId: string): Promise<void> {
    const allPanels = await prisma.panel.findMany({
        where: { projectId },
    });

    const allApproved = allPanels.every((p) => p.status === "APPROVED");
    
    await prisma.project.update({
        where: { id: projectId },
        data: { status: allApproved ? "DONE" : "VERIFYING" },
    });
}

/**
 * Build manual approval error message
 * Appends manual approval note to existing error message if present
 */
export function buildManualApprovalMessage(existingMessage?: string | null): string {
    const manualApprovalNote = "✅ 手动批准通过一致性检查";
    
    if (existingMessage) {
        return `${existingMessage} | ${manualApprovalNote}`;
    }
    
    return manualApprovalNote;
}

/**
 * Validate if a panel can be manually approved
 * Returns error message if validation fails, null if valid
 */
export function validatePanelForManualApproval(panel: Panel): string | null {
    if (!panelHasImage(panel)) {
        return "Cannot approve panel without an image. Please generate an image first.";
    }

    if (panel.status === "APPROVED") {
        return "Panel is already approved";
    }

    if (panel.status === "FAILED") {
        return "Cannot approve a panel that failed to generate. Please regenerate the panel first.";
    }

    return null;
}

