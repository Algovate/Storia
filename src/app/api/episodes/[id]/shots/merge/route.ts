import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { Prisma, Shot } from "@prisma/client";

export async function POST(
    req: NextRequest,
    props: { params: Promise<{ id: string }> }
) {
    const params = await props.params;
    const { id } = params;

    const authResult = await requireEpisodeOwnership(id);
    if (authResult instanceof NextResponse) return authResult;

    try {
        const body = await req.json();
        const { shotIds } = body;

        if (!Array.isArray(shotIds) || shotIds.length < 2) {
            return NextResponse.json(
                { error: "至少需要2个以上镜头才能合并" },
                { status: 400 }
            );
        }

        // Fetch all shots securely, ensuring they belong to this episode
        const shots = await prisma.shot.findMany({
            where: {
                id: { in: shotIds },
                scene: { story: { episodeId: id } },
            },
            include: { scene: true },
            orderBy: { order: "asc" },
        });

        if (shots.length !== shotIds.length) {
            return NextResponse.json(
                { error: "无效的镜头ID或镜头不属于当前剧集" },
                { status: 400 }
            );
        }

        // Ensure all shots belong to the same scene
        const sceneIds = new Set(shots.map((s: Shot) => s.sceneId));
        if (sceneIds.size > 1) {
            return NextResponse.json(
                { error: "只能合并同一场景内的镜头" },
                { status: 400 }
            );
        }
        const sceneId = Array.from(sceneIds)[0];

        // Identify existing panels related to these shots
        const oldPanelIds = shots.map((s: Shot) => s.panelId).filter(Boolean) as string[];
        const uniqueOldPanelIds = Array.from(new Set(oldPanelIds));

        // Find the lowest order among affected panels to place the new panel correctly
        let minOrder = 0;
        if (uniqueOldPanelIds.length > 0) {
            const affectedPanels = await prisma.panel.findMany({
                where: { id: { in: uniqueOldPanelIds } },
                select: { order: true },
            });
            if (affectedPanels.length > 0) {
                minOrder = Math.min(...affectedPanels.map((p: any) => p.order));
            }
        } else {
            // fallback: find the order of the last panel in this scene
            const lastPanel = await prisma.panel.findFirst({
                where: { sceneId: sceneId },
                orderBy: { order: "desc" },
            });
            minOrder = lastPanel ? lastPanel.order + 1 : 0;
        }

        // Combine fields logically
        const combinedAction = shots.map((s: Shot) => s.action).filter(Boolean).join(" ");
        const combinedDialogue = shots.map((s: Shot) => s.dialogue).filter(Boolean).join("\n---\n");
        const combinedEmotion = shots.map((s: Shot) => s.emotion).filter(Boolean).join(", ");
        
        let allCharacters: string[] = [];
        shots.forEach((s: Shot) => {
            if (s.characters) {
                try {
                    const parsed = JSON.parse(s.characters);
                    if (Array.isArray(parsed)) allCharacters.push(...parsed);
                } catch {
                    // Ignore parsing errors
                }
            }
        });
        const uniqueCharacters = Array.from(new Set(allCharacters));

        // Start transaction
        await prisma.$transaction(async (tx: any) => {
            // Check if any uniqueOldPanelIds have shots outside of shotIds
            const panelsToDelete = [];
            for (const pId of uniqueOldPanelIds) {
                const otherShotsCount = await tx.shot.count({
                    where: {
                        panelId: pId,
                        id: { notIn: shotIds },
                    },
                });
                if (otherShotsCount === 0) {
                    panelsToDelete.push(pId);
                }
            }

            // Create new merged panel
            const newPanel = await tx.panel.create({
                data: {
                    episodeId: id,
                    sceneId: sceneId,
                    order: minOrder,
                    status: "PENDING",
                    action: combinedAction || "合并分镜",
                    dialogue: combinedDialogue || null,
                    emotion: combinedEmotion || null,
                    charactersOnScreen: uniqueCharacters.length > 0 ? JSON.stringify(uniqueCharacters) : null,
                    shots: {
                        connect: shotIds.map((sid) => ({ id: sid })),
                    },
                },
            });

            // Delete empty old panels
            if (panelsToDelete.length > 0) {
                await tx.panel.deleteMany({
                    where: { id: { in: panelsToDelete } },
                });
            }

            // Re-order panels in this episode to fix gaps and handle the newly inserted panel properly
            // Get all remaining panels in episode
            const allPanels = await tx.panel.findMany({
                where: { episodeId: id },
                orderBy: [
                    { scene: { order: 'asc' } },
                    { order: 'asc' },
                    { createdAt: 'asc' }
                ],
                select: { id: true, order: true }
            });

            // Reassign orders safely
            for (let i = 0; i < allPanels.length; i++) {
                if (allPanels[i].order !== i) {
                    await tx.panel.update({
                        where: { id: allPanels[i].id },
                        data: { order: i },
                    });
                }
            }
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Merge shots error:", error);
        return NextResponse.json(
            { error: "合并镜头时发生错误" },
            { status: 500 }
        );
    }
}
