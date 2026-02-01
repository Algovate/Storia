
import { ComfyUIWorkflow } from "./workflows/base";
import { ConfigurableComfyWorkflow } from "./workflows/configurable";
import { qwenImageConfig, wanVideoConfig, wanVaceConfig } from "./workflow-definitions";
import { ImageGenerationOutput, VideoGenerationOutput } from "../../types";

export class WorkflowRegistry {
    private static instance: WorkflowRegistry;
    private workflows: Map<string, () => ComfyUIWorkflow<any, any>>;

    private constructor() {
        this.workflows = new Map();
        this.registerDefaultWorkflows();
    }

    static getInstance(): WorkflowRegistry {
        if (!WorkflowRegistry.instance) {
            WorkflowRegistry.instance = new WorkflowRegistry();
        }
        return WorkflowRegistry.instance;
    }

    private registerDefaultWorkflows() {
        // --- Image Mapper ---
        const imageResultMapper = (result: { data: Buffer, mimeType: string }): ImageGenerationOutput => ({
            imageData: result.data.toString('base64'),
            mimeType: result.mimeType || "image/png"
        });

        // --- Video Mapper ---
        const videoResultMapper = (result: { data: Buffer, mimeType: string }): VideoGenerationOutput => ({
            videoData: result.data.toString('base64'),
            mimeType: result.mimeType || "video/mp4"
        });

        // --- Image Models ---
        this.register("qwen-image-2512", () => new ConfigurableComfyWorkflow(
            qwenImageConfig.path,
            qwenImageConfig.mapping,
            imageResultMapper
        ));

        // --- Video Models ---
        const wanVideoFactory = () => new ConfigurableComfyWorkflow(
            wanVideoConfig.path,
            wanVideoConfig.mapping,
            videoResultMapper
        );

        this.register("wan-video-14b", wanVideoFactory);
        this.register("wan2.1-i2v", wanVideoFactory);

        this.register("wan-vace-14b", () => new ConfigurableComfyWorkflow(
            wanVaceConfig.path,
            wanVaceConfig.mapping,
            videoResultMapper
        ));
    }

    register(modelId: string, factory: () => ComfyUIWorkflow<any, any>) {
        this.workflows.set(modelId, factory);
    }

    getWorkflow(modelId: string): ComfyUIWorkflow<any, any> | undefined {
        const factory = this.workflows.get(modelId);
        return factory ? factory() : undefined;
    }
}
