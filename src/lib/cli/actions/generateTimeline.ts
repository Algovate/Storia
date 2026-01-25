import prisma from '@/lib/infra/db';
import { generateShotTimelinePlan } from '@/lib/ai/shotTimelinePlanner';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';
import type { StepOutput } from './types';
import { formatElapsedTime, formatSuccessMessage, extractErrorMessage } from './utils';
import { getSceneLocationSetting } from '@/lib/scene/utils';

export interface TimelineActionResult {
    stepOutput: StepOutput;
    plan: any;
    formattedTimeline: string | null;
}

/**
 * Builds input for shot timeline generation
 */
function buildTimelineInput(
    panel: any,
    previousPanel: any,
    dryRun: boolean,
    model?: string
) {
    return {
        action: panel.action || "",
        sceneDescription: getSceneLocationSetting(panel.scene) || null,
        emotion: panel.emotion || null,
        cameraMotion: panel.cameraMotion || null,
        cameraType: panel.cameraType || null,
        focalLength: panel.focalLength ?? null,
        startFrameDescription: panel.startFrameDescription ?? null,
        dialogue: panel.dialogue || null,
        narration: null,
        duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
        previousPanelContext: previousPanel
            ? {
                  action: previousPanel.action,
                  emotion: previousPanel.emotion,
                  cameraMotion: previousPanel.cameraMotion,
                  transitionType: previousPanel.transitionType,
              }
            : null,
        dryRun,
        model,
    };
}

/**
 * Saves timeline plan to database
 */
async function saveTimelinePlan(
    panelId: string,
    formattedTimeline: string,
    plan: any
): Promise<void> {
    await prisma.panel.update({
        where: { id: panelId },
        data: {
            shotTimeline: formattedTimeline,
            shotTimelinePlanJson: JSON.stringify(plan),
            shotTimelineUpdatedAt: new Date(),
        },
    });
}

export async function generateTimelineAction(
    panel: any,
    previousPanel: any,
    dryRun: boolean,
    forceRegenerate: boolean,
    model?: string
): Promise<TimelineActionResult> {
    const { section, success, error: logError, isVerbose } = await import('@/lib/cli/utils/logger');
    if (isVerbose()) {
        section("=== STEP 1: Checking/Generating Shot Timeline ===");
    }

    if (panel.shotTimeline && panel.shotTimelinePlanJson && !forceRegenerate) {
        success("Existing timeline found (skipping)");
        try {
            const plan = JSON.parse(panel.shotTimelinePlanJson);
            return {
                stepOutput: {
                    step: 1,
                    name: "shot_timeline",
                    startTime: new Date().toISOString(),
                    skipped: true,
                    success: true,
                },
                plan,
                formattedTimeline: panel.shotTimeline,
            };
        } catch {
            // Continue with generation if parsing fails
        }
    }

    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 1,
        name: "shot_timeline",
        startTime: new Date().toISOString(),
    };

    try {
        const input = buildTimelineInput(panel, previousPanel, dryRun, model);

        if (dryRun) {
            const result = await generateShotTimelinePlan(input);
            stepOutput.output = { dryRun: true, request: result };
            stepOutput.success = true;
            return { stepOutput, plan: null, formattedTimeline: null };
        }

        // Generate timeline plan
        const plan = await generateShotTimelinePlan(input);
        const formattedTimeline = formatShotTimeline(plan.phases);

        // Save to database
        await saveTimelinePlan(panel.id, formattedTimeline, plan);

        const elapsed = formatElapsedTime(startTime);
        success(formatSuccessMessage('Timeline generated', undefined, elapsed, { phases: plan.phaseCount }));

        stepOutput.output = { plan, formattedTimeline, phaseCount: plan.phaseCount };
        stepOutput.success = true;
        stepOutput.elapsedTimeMs = Date.now() - startTime;

        return { stepOutput, plan, formattedTimeline };
    } catch (e) {
        stepOutput.success = false;
        // Only include error message, not full error object to avoid leaking base64 data
        const errorMessage = extractErrorMessage(e);
        stepOutput.error = errorMessage;
        logError(`Step 1 failed: ${errorMessage}`);
        throw e;
    }
}
