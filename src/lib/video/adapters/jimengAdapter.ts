import { getProvider } from "@/lib/ai/providers";
import type { JimengProvider } from "@/lib/ai/providers/jimeng";
import { getVideoModelCapabilities } from "@/lib/modelCapabilities";
import { getVideoModelInfo } from "@/lib/modelCapabilities/loader";
import type { VideoShotSpec } from "@/types/shotSpec";
import type { AdapterCapabilities, GenerationResult, TaskStatus, VideoAdapter } from "./index";
import { registerAdapter } from "./index";

export class JimengAdapter implements VideoAdapter {
    name = "jimeng";

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        try {
            const provider = getProvider("jimeng");
            if (!provider || !provider.generateVideo) {
                return { success: false, error: "Jimeng provider not available" };
            }

            const modelKey = spec.parameters.model || "jimeng-video-3.0";
            const modelInfo = getVideoModelInfo(modelKey);
            const modelId = modelInfo.modelId || modelKey;

            const result = await provider.generateVideo({
                prompt: spec.inputs.positivePrompt,
                duration: spec.parameters.duration,
                aspectRatio: spec.inputs.aspectRatio || spec.parameters.aspectRatio,
                resolution: spec.parameters.resolution as "720p" | "1080p" | undefined,
                startFrame: spec.inputs.startImage || undefined,
                endFrame: spec.inputs.endImage || undefined,
                modelOverride: modelId,
                withAudio: false,
            });

            return {
                success: true,
                taskId: result.taskId,
                assetUrl: result.videoData,
                metadata: {
                    mimeType: result.mimeType,
                },
                debug: result.debug,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }

    async checkStatus(taskId: string): Promise<TaskStatus> {
        const provider = getProvider("jimeng") as JimengProvider & {
            getTaskStatus?: (taskId: string) => Promise<TaskStatus>;
        };
        if (provider?.getTaskStatus) {
            return provider.getTaskStatus(taskId);
        }
        return { status: "failed", error: "Jimeng provider does not support status checking" };
    }

    getCapabilities(modelName?: string): AdapterCapabilities {
        const resolvedModel = modelName || "jimeng-video-3.0";
        const modelCaps = getVideoModelCapabilities(resolvedModel);

        return {
            supportsKeyframeConstraint: modelCaps.supportsStartFrame,
            supportsEndFrame: modelCaps.supportsEndFrame,
            maxDuration: modelCaps.maxDuration,
            minDuration: modelCaps.minDuration,
            supportedDurations: modelCaps.supportedDurations,
            asyncGeneration: modelCaps.asyncGeneration,
            resolutions: modelCaps.resolutions,
            supportsAudio: modelCaps.supportsAudio,
            supportedAspectRatios: modelCaps.supportedAspectRatios,
        };
    }
}

registerAdapter("jimeng-video-2.0", () => new JimengAdapter());
registerAdapter("jimeng-video-2.0-pro", () => new JimengAdapter());
registerAdapter("jimeng-video-3.0", () => new JimengAdapter());
registerAdapter("jimeng-video-3.0-fast", () => new JimengAdapter());
registerAdapter("jimeng-video-3.0-pro", () => new JimengAdapter());
registerAdapter("jimeng-video-3.5-pro", () => new JimengAdapter());
registerAdapter("jimeng-video-seedance-2.0-fast", () => new JimengAdapter());
registerAdapter("jimeng-video-seedance-2.0", () => new JimengAdapter());
registerAdapter("jimeng-video-sora2", () => new JimengAdapter());
registerAdapter("jimeng-video-veo3", () => new JimengAdapter());
registerAdapter("jimeng-video-veo3.1", () => new JimengAdapter());

