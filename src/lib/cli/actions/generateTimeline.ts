import prisma from '@/lib/infra/db';
import { generateShotTimelinePlan } from '@/lib/ai/shotTimelinePlanner';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';

export async function generateTimelineAction(
    panel: any,
    previousPanel: any,
    dryRun: boolean,
    forceRegenerate: boolean,
    model?: string
) {
    console.log("=== STEP 1: Checking/Generating Shot Timeline ===");

    if (panel.shotTimeline && panel.shotTimelinePlanJson && !forceRegenerate) {
        console.log("✓ Existing timeline found (skipping)");
        try {
            const plan = JSON.parse(panel.shotTimelinePlanJson);
            return {
                stepOutput: { step: 1, skipped: true, success: true },
                plan,
                formattedTimeline: panel.shotTimeline
            };
        } catch { }
    }

    const stepOutput: any = { step: 1, name: "shot_timeline", startTime: new Date().toISOString() };
    const startTime = Date.now();

    try {
        const input = {
            action: panel.action || "",
            sceneDescription: panel.scene?.episodeLocation?.setting || null,
            emotion: panel.emotion || null,
            cameraMotion: panel.cameraMotion || null,
            cameraType: panel.cameraType || null,
            focalLength: panel.focalLength || null,
            dialogue: panel.dialogue || null,
            narration: null,
            duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
            previousPanelContext: previousPanel ? {
                action: previousPanel.action,
                emotion: previousPanel.emotion,
                cameraMotion: previousPanel.cameraMotion,
                transitionType: previousPanel.transitionType,
            } : null,
            dryRun,
            model,
        };

        if (dryRun) {
            const result = await generateShotTimelinePlan(input);
            stepOutput.output = { dryRun: true, request: result };
            return { stepOutput, plan: null, formattedTimeline: null };
        }

        const plan = await generateShotTimelinePlan(input);
        const formattedTimeline = formatShotTimeline(plan.phases);

        await prisma.panel.update({
            where: { id: panel.id },
            data: {
                shotTimeline: formattedTimeline,
                shotTimelinePlanJson: JSON.stringify(plan),
                shotTimelineUpdatedAt: new Date()
            }
        });
        console.log(`✓ Timeline generated and saved (${plan.phaseCount} phases)`);

        stepOutput.output = { plan, formattedTimeline, phaseCount: plan.phaseCount };
        stepOutput.success = true;
        stepOutput.elapsedTimeMs = Date.now() - startTime;

        return { stepOutput, plan, formattedTimeline };
    } catch (e) {
        stepOutput.success = false;
        // Only include error message, not full error object to avoid leaking base64 data
        const errorMessage = e instanceof Error ? e.message : String(e);
        stepOutput.error = errorMessage;
        console.error("Step 1 failed:", errorMessage);
        throw e;
    }
}
