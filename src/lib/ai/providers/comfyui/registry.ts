
import { ComfyUIWorkflow } from "./workflows/base";
import { ConfigurableComfyWorkflow } from "./workflows/configurable";
import { COMFY_WORKFLOWS } from "./workflow-definitions";
import { ImageGenerationOutput, VideoGenerationOutput } from "../types";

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
        // --- Result Mappers ---
        const imageResultMapper = (result: { data: Buffer, mimeType: string }): ImageGenerationOutput => ({
            imageData: result.data.toString('base64'),
            mimeType: result.mimeType || "image/png"
        });

        const videoResultMapper = (result: { data: Buffer, mimeType: string }): VideoGenerationOutput => ({
            videoData: result.data.toString('base64'),
            mimeType: result.mimeType || "video/mp4"
        });

        // --- Register Workflows ---
        COMFY_WORKFLOWS.forEach(def => {
            const mapper = def.type === 'image' ? imageResultMapper : videoResultMapper;
            const factory = () => new ConfigurableComfyWorkflow(
                def.path,
                def.mapping,
                mapper as any // Type assertion needed as ConfigurableComfyWorkflow expects specific output type
            );

            def.modelIds.forEach(modelId => {
                this.register(modelId, factory);
            });
        });
    }

    register(modelId: string, factory: () => ComfyUIWorkflow<any, any>) {
        this.workflows.set(modelId, factory);
    }

    getWorkflow(modelId: string): ComfyUIWorkflow<any, any> | undefined {
        const factory = this.workflows.get(modelId);
        return factory ? factory() : undefined;
    }
}
