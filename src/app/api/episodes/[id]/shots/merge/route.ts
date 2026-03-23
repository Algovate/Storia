import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { Shot } from "@prisma/client";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";

/**
 * Concatenate shot timeline phases from multiple source panels.
 * Adjusts timestamps so phases run consecutively.
 * Falls back to building 1 phase per shot if no panel has a timeline.
 */
function concatenateTimelinePlans(
    panelPlans: Array<ShotTimelinePlan | null>,
    fallbackShots: Shot[]
): ShotTimelinePlan {
    // Collect all phases from existing panel timelines
    const allPhases: ShotTimelinePhase[] = [];
    let cursorTime = 0;

    for (const plan of panelPlans) {
        if (!plan || plan.phases.length === 0) continue;
        for (const phase of plan.phases) {
            const duration = phase.endTime - phase.startTime;
            allPhases.push({
                ...phase,
                startTime: cursorTime,
                endTime: cursorTime + duration,
            });
            cursorTime += duration;
        }
    }

    // Fallback: if no source panels had timelines, build 1 phase per shot
    if (allPhases.length === 0) {
        const phaseSeconds = 4;
        fallbackShots.forEach((shot, i) => {
            const startTime = i * phaseSeconds;
            allPhases.push({
                startTime,
                endTime: startTime + phaseSeconds,
                label: i === 0 ? "Phase 1 - Opening"
                    : i === fallbackShots.length - 1 ? `Phase ${i + 1} - Closing`
                    : `Phase ${i + 1}`,
                sceneDescription: shot.action || "",
                action: shot.action || "",
                dialogue: shot.dialogue || null,
                narration: null,
                description: [
                    shot.action,
                    shot.dialogue ? `对白：${shot.dialogue}` : "",
                ].filter(Boolean).join("。"),
                cameraInfo: "35mm, static",
                purpose: `Shot ${i + 1} of merged sequence`,
            });
        });
    }

    return { phaseCount: allPhases.length, phases: allPhases };
}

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

        // Fetch shots — verified to belong to this episode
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

        // All shots must belong to the same scene
        const sceneIds = new Set(shots.map((s: Shot) => s.sceneId));
        if (sceneIds.size > 1) {
            return NextResponse.json(
                { error: "只能合并同一场景内的镜头" },
                { status: 400 }
            );
        }
        const sceneId = Array.from(sceneIds)[0];

        // Find source panels and their existing shot timelines
        const oldPanelIds = shots.map((s: Shot) => s.panelId).filter(Boolean) as string[];
        const uniqueOldPanelIds = Array.from(new Set(oldPanelIds));

        let minOrder = 0;
        let panelPlans: Array<ShotTimelinePlan | null> = [];

        if (uniqueOldPanelIds.length > 0) {
            const affectedPanels = await prisma.panel.findMany({
                where: { id: { in: uniqueOldPanelIds } },
                select: { id: true, order: true, shotTimelinePlanJson: true, promptConstraints: true },
                orderBy: { order: "asc" },
            });

            if (affectedPanels.length > 0) {
                minOrder = Math.min(...affectedPanels.map((p: any) => p.order));

                // Parse and collect the timeline plan and prompt constraints from each source panel (in order)
                panelPlans = affectedPanels.map((p: any) => {
                    try {
                        return p.shotTimelinePlanJson
                            ? (JSON.parse(p.shotTimelinePlanJson) as ShotTimelinePlan)
                            : null;
                    } catch {
                        return null;
                    }
                });

                // Collect prompt constraints
                affectedPanels.forEach((p: any) => {
                    if (p.promptConstraints) {
                        try {
                            const parsed = JSON.parse(p.promptConstraints);
                            if (Array.isArray(parsed.positive)) allPositivePrompts.push(...parsed.positive);
                            if (Array.isArray(parsed.negative)) allNegativePrompts.push(...parsed.negative);
                        } catch { /* ignore */ }
                    }
                });
            }
        } else {
            const lastPanel = await prisma.panel.findFirst({
                where: { sceneId: sceneId },
                orderBy: { order: "desc" },
            });
            minOrder = lastPanel ? lastPanel.order + 1 : 0;
        }

        // Combine flat text fields
        const combinedAction = shots.map((s: Shot) => s.action).filter(Boolean).join(" ");
        const combinedDialogue = shots.map((s: Shot) => s.dialogue).filter(Boolean).join("\n---\n");
        const combinedEmotion = shots.map((s: Shot) => s.emotion).filter(Boolean).join(", ");

        const allCharacters: string[] = [];
        const allItems: string[] = [];
        const allIncludeOnly: string[] = [];
        const allExclude: string[] = [];
        const allPositivePrompts: string[] = [];
        const allNegativePrompts: string[] = [];

        shots.forEach((s: Shot) => {
            // Merge Characters
            if (s.characters) {
                try {
                    const parsed = JSON.parse(s.characters);
                    if (Array.isArray(parsed)) allCharacters.push(...parsed);
                } catch { /* ignore */ }
            }
            // Merge Items
            if (s.itemsOnScreen) {
                try {
                    const parsed = JSON.parse(s.itemsOnScreen);
                    if (Array.isArray(parsed)) allItems.push(...parsed);
                } catch { /* ignore */ }
            }
            // Merge Character Constraints
            if (s.characterConstraints) {
                try {
                    const parsed = JSON.parse(s.characterConstraints);
                    if (Array.isArray(parsed.includeOnly)) allIncludeOnly.push(...parsed.includeOnly);
                    if (Array.isArray(parsed.exclude)) allExclude.push(...parsed.exclude);
                } catch { /* ignore */ }
            }
        });

        const uniqueCharacters = Array.from(new Set(allCharacters));
        const uniqueItems = Array.from(new Set(allItems));
        const mergedConstraints = {
            includeOnly: Array.from(new Set(allIncludeOnly)),
            exclude: Array.from(new Set(allExclude)),
        };
        const mergedPromptConstraints = {
            positive: Array.from(new Set(allPositivePrompts)),
            negative: Array.from(new Set(allNegativePrompts)),
        };

        // KEY FIX: concatenate all phases from source panels (preserves 4+4=8 phases)
        // Only falls back to shot-based reconstruction if panels had no timelines.
        const timelinePlan = concatenateTimelinePlans(panelPlans, shots);
        const shotTimeline = formatShotTimeline(timelinePlan.phases);

        await prisma.$transaction(async (tx: any) => {
            // Determine which old panels become empty after the merge
            const panelsToDelete: string[] = [];
            for (const pId of uniqueOldPanelIds) {
                const otherShotsCount = await tx.shot.count({
                    where: { panelId: pId, id: { notIn: shotIds } },
                });
                if (otherShotsCount === 0) panelsToDelete.push(pId);
            }

            // Create merged panel with full multi-phase narrative preserved
            await tx.panel.create({
                data: {
                    episodeId: id,
                    sceneId: sceneId,
                    order: minOrder,
                    status: "PENDING",
                    action: combinedAction || "合并分镜",
                    dialogue: combinedDialogue || null,
                    emotion: combinedEmotion || null,
                    charactersOnScreen:
                        uniqueCharacters.length > 0
                            ? JSON.stringify(uniqueCharacters)
                            : null,
                    itemsOnScreen:
                        uniqueItems.length > 0
                            ? JSON.stringify(uniqueItems)
                            : null,
                    characterConstraints:
                        mergedConstraints.includeOnly.length > 0 || mergedConstraints.exclude.length > 0
                            ? JSON.stringify(mergedConstraints)
                            : null,
                    promptConstraints:
                        mergedPromptConstraints.positive.length > 0 || mergedPromptConstraints.negative.length > 0
                            ? JSON.stringify(mergedPromptConstraints)
                            : null,
                    shotTimeline: shotTimeline || null,
                    shotTimelinePlanJson: JSON.stringify(timelinePlan),
                    // Visual parameters inherited from the FIRST shot in the sequence
                    startFrameDescription: shots[0].startFrameDescription || shots[0].action || "开始画面",
                    cameraType: shots[0].cameraType || null,
                    cameraAngle: shots[0].cameraAngle || null,
                    shots: {
                        connect: shotIds.map((sid) => ({ id: sid })),
                    },
                },
            });

            // Delete orphaned source panels
            if (panelsToDelete.length > 0) {
                await tx.panel.deleteMany({ where: { id: { in: panelsToDelete } } });
            }

            // Re-order all episode panels to close any gaps
            const allPanels = await tx.panel.findMany({
                where: { episodeId: id },
                orderBy: [
                    { scene: { order: "asc" } },
                    { order: "asc" },
                    { createdAt: "asc" },
                ],
                select: { id: true, order: true },
            });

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
        return NextResponse.json({ error: "合并镜头时发生错误" }, { status: 500 });
    }
}
