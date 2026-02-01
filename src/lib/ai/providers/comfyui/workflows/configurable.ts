
import { ComfyBaseWorkflow, CommonGenerationInput } from "./common";
import { WorkflowContext } from "./base";

export interface UniversalWorkflowNodeMapping {
    // Prompt
    promptNodeId?: string;
    promptInputKey?: string; // Default: 'text' or 'value'
    negativePromptNodeId?: string;
    negativePromptInputKey?: string; // Default: 'text' or 'value'

    // Seed
    seedNodeIds?: string[];
    seedInputKey?: string; // Default: 'seed' or 'noise_seed'

    // Resolution
    resolutionNodeId?: string;
    widthInputKey?: string; // Default: 'width'
    heightInputKey?: string; // Default: 'height'
    defaultSquareSize?: number;

    // Inputs (Image or Video)
    inputImageNodeId?: string; // Maps to input.image or input.startFrame
    inputImageInputKey?: string; // Default: 'image'

    endImageNodeId?: string; // Maps to input.endFrame
    endImageInputKey?: string; // Default: 'image'

    // Static Overrides
    staticOverrides?: {
        [nodeId: string]: {
            [key: string]: any
        }
    };
}

export type ResultMapper<O> = (result: { data: Buffer; mimeType: string }) => O;

export class ConfigurableComfyWorkflow<Input extends CommonGenerationInput, Output> extends ComfyBaseWorkflow<Input, Output> {
    mapping: UniversalWorkflowNodeMapping;
    workflowPath: string;
    resultMapper: ResultMapper<Output>;

    constructor(
        workflowPath: string,
        mapping: UniversalWorkflowNodeMapping,
        resultMapper: ResultMapper<Output>
    ) {
        super();
        this.workflowPath = workflowPath;
        this.mapping = mapping;
        this.resultMapper = resultMapper;
    }

    async prepare(input: Input, context: WorkflowContext): Promise<any> {
        const workflow = await this.loadWorkflowJson();

        this.patchPrompt(workflow, input);
        this.patchSeeds(workflow);
        this.patchResolution(workflow, input);
        await this.patchInputImages(workflow, input, context);
        this.patchStaticOverrides(workflow);

        return workflow;
    }

    private patchPrompt(workflow: any, input: Input) {
        if (this.mapping.promptNodeId && input.prompt) {
            this.patchNodeInput(
                workflow,
                this.mapping.promptNodeId,
                this.mapping.promptInputKey || "text",
                input.prompt
            );
        }

        if (this.mapping.negativePromptNodeId && input.negativePrompt) {
            this.patchNodeInput(
                workflow,
                this.mapping.negativePromptNodeId,
                this.mapping.negativePromptInputKey || "text",
                input.negativePrompt
            );
        }
    }

    private patchSeeds(workflow: any) {
        if (this.mapping.seedNodeIds) {
            const seed = this.generateSeed();
            for (const seedId of this.mapping.seedNodeIds) {
                let key = this.mapping.seedInputKey;
                if (!key) {
                    if (workflow[seedId]?.inputs && 'seed' in workflow[seedId].inputs) {
                        key = 'seed';
                    } else {
                        key = 'noise_seed';
                    }
                }
                this.patchNodeInput(workflow, seedId, key, seed);
            }
        }
    }

    private patchResolution(workflow: any, input: Input) {
        if (this.mapping.resolutionNodeId) {
            const { width, height } = this.getResolution(input, this.mapping.defaultSquareSize || 720);
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.widthInputKey || "width", width);
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.heightInputKey || "height", height);
        }
    }

    private async patchInputImages(workflow: any, input: Input, context: WorkflowContext) {
        // Handle Input Image (Image or Start Frame)
        if (this.mapping.inputImageNodeId) {
            const imageSrc = input.image || input.startFrame;

            if (imageSrc) {
                const filename = await this.uploadImage(context, imageSrc, "upload_input");
                this.patchNodeInput(
                    workflow,
                    this.mapping.inputImageNodeId,
                    this.mapping.inputImageInputKey || "image",
                    filename
                );
            } else {
                console.warn(`[ConfigurableComfyWorkflow] inputImageNodeId defined but no image/startFrame provided.`);
            }
        }

        // Handle End Frame (Optional)
        if (this.mapping.endImageNodeId) {
            if (input.endFrame) {
                const endFilename = await this.uploadImage(context, input.endFrame, "upload_end");
                this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", endFilename);
            } else {
                // Fallback: If start frame exists, use it for end frame (Wan logic)
                const startImageSrc = input.image || input.startFrame;
                if (startImageSrc) {
                    const fallbackFilename = await this.uploadImage(context, startImageSrc, "upload_fallback_end");
                    this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", fallbackFilename);
                }
            }
        }
    }

    private patchStaticOverrides(workflow: any) {
        if (this.mapping.staticOverrides) {
            for (const [nodeId, overrides] of Object.entries(this.mapping.staticOverrides)) {
                for (const [key, value] of Object.entries(overrides)) {
                    this.patchNodeInput(workflow, nodeId, key, value);
                }
            }
        }
    }

    async processResult(result: { data: Buffer; mimeType: string }): Promise<Output> {
        return this.resultMapper(result);
    }
}
