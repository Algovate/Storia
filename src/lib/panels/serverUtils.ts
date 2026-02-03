import {
    loadPublicImageAsBase64,
    loadPublicImageAsBase64WithTransform,
    type ImageTransformOptions,
    type Base64ImageResult,
} from "@/lib/image/operations";
import prisma from "@/lib/infra/db";

// ============================================================================
// Image Utilities (Server Only)
// ============================================================================

// Helper to load image as base64 from URL
export async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    return loadPublicImageAsBase64(imageUrl);
}

// Used by perception analysis to reduce payload size when configured.
export async function loadImageAsBase64ForPerception(
    imageUrl: string,
    options?: ImageTransformOptions
): Promise<Base64ImageResult | undefined> {
    return loadPublicImageAsBase64WithTransform(imageUrl, options);
}

// ============================================================================
// Episode Status Management (Server Only)
// ============================================================================

/**
 * Update episode status based on panel statuses
 */
export async function updateEpisodeStatusFromPanels(episodeId: string): Promise<void> {
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        select: { status: true },
    });

    if (panels.length === 0) {
        return; // No panels, keep current status
    }

    const allApproved = panels.every(p => p.status === "APPROVED");
    const hasGenerating = panels.some(p =>
        p.status === "GENERATING" || p.status === "CHECKING" || p.status === "PENDING"
    );
    const hasFailed = panels.some(p => p.status === "FAILED" || p.status === "REJECTED");

    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: { status: true },
    });

    if (!episode) return;

    let newStatus = episode.status;

    // Determine new status based on panel states
    if (allApproved) {
        newStatus = "DONE";
    } else if (hasGenerating) {
        newStatus = "GENERATING";
    } else if (hasFailed && episode.status !== "DONE") {
        // Only update if not already DONE (allows manual override)
        const initialStates = ["INIT", "STORY_READY", "REF_READY"];
        if (initialStates.includes(episode.status)) {
            newStatus = "GENERATING";
        }
    }

    // Only update if status changed
    if (newStatus !== episode.status) {
        await prisma.episode.update({
            where: { id: episodeId },
            data: { status: newStatus },
        });
    }
}

// ============================================================================
// Panel Order Management (Server Only)
// ============================================================================

/**
 * Resequence panel orders to be consecutive (0, 1, 2, ...)
 */
export async function resequencePanelOrders(episodeId: string): Promise<void> {
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        select: { id: true },
        orderBy: { order: "asc" },
    });

    if (panels.length === 0) return;

    await prisma.$transaction(
        panels.map((panel, index) =>
            prisma.panel.update({
                where: { id: panel.id },
                data: { order: index },
            })
        )
    );
}

/**
 * 获取指定分镜的下一个分镜（按 order 排序）
 */
export async function getNextPanel(
    episodeId: string,
    currentOrder: number
): Promise<{ id: string; imageUrl: string | null; shotTimelineGridImageUrl: string | null } | null> {
    return await prisma.panel.findFirst({
        where: {
            episodeId,
            order: { gt: currentOrder }
        },
        select: {
            id: true,
            imageUrl: true,
            shotTimelineGridImageUrl: true,
        },
        orderBy: { order: 'asc' }
    });
}

/**
 * Resolve the end frame URL for auto-linking (Server-side)
 * logic: if autoLinkEndFrame is true, fetch next panel and return its grid image (priority) or image url
 */
export async function resolveAutoLinkEndFrame(
    panel: { episodeId: string; order: number; autoLinkEndFrame: boolean | null }
): Promise<string | null> {
    if (panel.autoLinkEndFrame !== true) {
        return null;
    }

    const nextPanel = await getNextPanel(panel.episodeId, panel.order);
    if (!nextPanel) return null;

    // Priority: shotTimelineGridImageUrl > imageUrl
    return nextPanel.shotTimelineGridImageUrl || nextPanel.imageUrl;
}

/**
 * Resolve scene ID for a panel
 * Priority: provided sceneId > sourcePanel sceneId > first scene in episode
 */
export async function resolveSceneId(
    episodeId: string,
    providedSceneId?: string | null,
    sourcePanelSceneId?: string | null
): Promise<string | null> {
    // Try provided sceneId first
    if (providedSceneId) {
        const scene = await prisma.scene.findFirst({
            where: { id: providedSceneId, story: { episodeId } },
        });
        if (scene) return scene.id;
    }

    // Try source panel's sceneId
    if (sourcePanelSceneId) {
        const scene = await prisma.scene.findFirst({
            where: { id: sourcePanelSceneId, story: { episodeId } },
        });
        if (scene) return scene.id;
    }

    // Fallback: first scene in episode
    const firstScene = await prisma.scene.findFirst({
        where: { story: { episodeId } },
        orderBy: { order: "asc" },
    });

    return firstScene?.id ?? null;
}

/**
 * Shift panel orders to make room for a new panel at the specified order
 * All panels with order >= newOrder will have their order incremented by 1
 */
export async function shiftPanelOrders(episodeId: string, newOrder: number): Promise<void> {
    const panelsToShift = await prisma.panel.findMany({
        where: { episodeId, order: { gte: newOrder } },
        select: { id: true, order: true },
    });

    if (panelsToShift.length === 0) return;

    await prisma.$transaction(
        panelsToShift.map(panel =>
            prisma.panel.update({
                where: { id: panel.id },
                data: { order: panel.order + 1 },
            })
        )
    );
}
