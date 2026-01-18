import prisma from '@/lib/infra/db';
import { prepareVideoGenerationContext } from '@/lib/video/contextBuilder';
import { getVideoAdapter, type TaskStatus } from '@/lib/video/adapters';
import { getVideoModelInfo } from '@/lib/modelCapabilities/loader';
import type { StepOutput } from './types';
import { formatElapsedTime, extractErrorMessage } from './utils';

export async function generateVideoAction(
    panel: any,
    dryRun: boolean,
    model?: string
): Promise<StepOutput> {
    const { section, verbose, success, error: logError } = await import('@/lib/cli/utils/logger');
    section("=== STEP 3: Generating Video Clip ===");
    
    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 3,
        name: "video_clip",
        startTime: new Date().toISOString(),
    };

    try {
        const videoContext = await prepareVideoGenerationContext(panel.id, model);

        if (!dryRun) {
            const modelId = model || videoContext.model;

            // Output model information for visibility
            const modelInfo = getVideoModelInfo(modelId);
            const displayName = modelInfo.name || modelId;
            const provider = modelInfo.provider || 'unknown';
            verbose(`Using model: ${displayName} (${provider}/${modelInfo.modelId})`);

            const adapter = getVideoAdapter(modelId);
            const result = await adapter.generate(videoContext.shotSpec);
            if (!result.success) throw new Error(result.error || "Video generation failed");

            if (result.taskId && adapter.checkStatus) {
                verbose(`Task ID: ${result.taskId}, polling...`);
                // Simple polling loop
                let status: TaskStatus = { status: 'processing' };
                while (status.status === 'processing' || status.status === 'pending') {
                    await new Promise((r) => setTimeout(r, 5000));
                    status = await adapter.checkStatus(result.taskId);
                    verbose(
                        `Status: ${status.status}${status.progress ? ` (${status.progress}%)` : ''}`
                    );
                }

                if (status.status === 'completed' && status.assetUrl) {
                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { videoUrl: status.assetUrl },
                    });
                    const elapsed = formatElapsedTime(startTime);
                    success(`Video completed (${elapsed}s): ${status.assetUrl}`);
                    stepOutput.output = { success: true, videoUrl: status.assetUrl };
                } else {
                    throw new Error(`Video failed: ${status.error || 'Unknown error'}`);
                }
            } else if (result.assetUrl) {
                // Synchronous success
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { videoUrl: result.assetUrl },
                });
                const elapsed = formatElapsedTime(startTime);
                success(`Video completed (${elapsed}s): ${result.assetUrl}`);
                stepOutput.output = { success: true, videoUrl: result.assetUrl };
            }
        } else {
            stepOutput.output = { dryRun: true };
        }

        stepOutput.success = true;
        stepOutput.elapsedTimeMs = Date.now() - startTime;
        return stepOutput;
    } catch (e) {
        stepOutput.success = false;
        // Only include error message, not full error object to avoid leaking base64 data
        const errorMessage = extractErrorMessage(e);
        stepOutput.error = errorMessage;
        logError(`Step 3 failed: ${errorMessage}`);
        throw e;
    }
}
