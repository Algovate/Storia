
import { ComfyBaseWorkflow } from "./common";
import { WorkflowContext } from "./base";
import { ImageGenerationInput, ImageGenerationOutput } from "../../types";

export interface ImageWorkflowNodeMapping {
    promptNodeId: string;
    promptInputKey?: string; // Default: 'text' or 'value'

    seedNodeId?: string;
    seedInputKey?: string; // Default: 'seed'

    resolutionNodeId?: string;
    widthInputKey?: string; // Default: 'width'
    heightInputKey?: string; // Default: 'height'
    defaultSquareSize?: number; // Default: 720 (or 1024 for models like Qwen)

    // Static value overrides (e.g. for specific model files)
    staticOverrides?: {
        [nodeId: string]: {
            [key: string]: any
        }
    };
}

export abstract class ConfigurableComfyImageWorkflow extends ComfyBaseWorkflow<ImageGenerationInput, ImageGenerationOutput> {
    abstract mapping: ImageWorkflowNodeMapping;

    async prepare(input: ImageGenerationInput, context: WorkflowContext): Promise<any> {
        const workflow = await this.loadWorkflowJson();

        // 1. Patch Prompt
        this.patchNodeInput(
            workflow,
            this.mapping.promptNodeId,
            this.mapping.promptInputKey || "text",
            input.prompt
        );

        // 2. Patch Seed
        if (this.mapping.seedNodeId) {
            this.patchNodeInput(
                workflow,
                this.mapping.seedNodeId,
                this.mapping.seedInputKey || "seed",
                this.generateSeed()
            );
        }

        // 3. Handle Resolution
        if (this.mapping.resolutionNodeId) {
            const { width, height } = this.getResolution(input, this.mapping.defaultSquareSize || 720);

            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.widthInputKey || "width", width);
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.heightInputKey || "height", height);
        }

        // 4. Apply Static Overrides
        if (this.mapping.staticOverrides) {
            for (const [nodeId, overrides] of Object.entries(this.mapping.staticOverrides)) {
                for (const [key, value] of Object.entries(overrides)) {
                    this.patchNodeInput(workflow, nodeId, key, value);
                }
            }
        }

        return workflow;
    }

    async processResult(result: { data: Buffer; mimeType: string }): Promise<ImageGenerationOutput> {
        return {
            imageData: result.data.toString('base64'),
            mimeType: result.mimeType || "image/png"
        };
    }
}
