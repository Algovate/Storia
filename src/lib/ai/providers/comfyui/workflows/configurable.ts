
import { ComfyBaseWorkflow, CommonGenerationInput } from "./common";
import { WorkflowContext } from "./base";

export interface UniversalWorkflowNodeMapping {
    // Prompt
    promptNodeId?: string;
    promptInputKey?: string; // Default: 'text' or 'value'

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

        // 1. Patch Prompt
        if (this.mapping.promptNodeId && input.prompt) {
            this.patchNodeInput(
                workflow,
                this.mapping.promptNodeId,
                this.mapping.promptInputKey || "text",
                input.prompt
            );
        }

        // 2. Patch Seeds
        if (this.mapping.seedNodeIds) {
            const seed = this.generateSeed();
            for (const seedId of this.mapping.seedNodeIds) {
                // Heuristic for default key if not provided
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

        // 3. Handle Resolution
        if (this.mapping.resolutionNodeId) {
            const { width, height } = this.getResolution(input, this.mapping.defaultSquareSize || 720);

            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.widthInputKey || "width", width);
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.heightInputKey || "height", height);
        }

        // 4. Handle Input Image (Image or Start Frame)
        if (this.mapping.inputImageNodeId) {
            // Check for 'image' or 'startFrame' in input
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
                // Warn or throw if input image is required but missing?
                // For now, let's assume if the mapping exists, the input is expected.
                // However, some flows might be Text-to-Image OR Image-to-Image.
                // We'll proceed, but if the node requires valid input and gets undefined, it might fail later.
                console.warn(`[ConfigurableComfyWorkflow] inputImageNodeId defined but no image/startFrame provided.`);
            }
        }

        // 5. Handle End Frame (Optional)
        if (this.mapping.endImageNodeId) {
            if (input.endFrame) {
                const endFilename = await this.uploadImage(context, input.endFrame, "upload_end");
                this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", endFilename);
            } else {
                // Fallback logic: If start frame exists, use it? Or leave as is?
                // Wan logic used start frame as fallback.
                const startImageSrc = input.image || input.startFrame;
                // We don't have the filename here easily unless we stored it above.
                // Let's re-upload or just ignore? 
                // Actually, reusing the upload logic is better.
                // Optimization: Note that uploadImage checks hash (if implemented) or just uploads. 
                // Let's simplified assumption: If end frame missing, and we have start frame, use start frame for end node?
                // Only if explicitly desired. The Wan workflow specifically did this.
                // Let's implement a safe fallback: if startImageSrc is available, we use that for endFrame.
                if (startImageSrc) {
                    // Note: This relies on uploadImage returning the same filename for same content? 
                    // actually uploadImage generates random filename. So we upload again. It's fine for now.
                    const fallbackFilename = await this.uploadImage(context, startImageSrc, "upload_fallback_end");
                    this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", fallbackFilename);
                }
            }
        }

        // 6. Apply Static Overrides
        if (this.mapping.staticOverrides) {
            for (const [nodeId, overrides] of Object.entries(this.mapping.staticOverrides)) {
                for (const [key, value] of Object.entries(overrides)) {
                    this.patchNodeInput(workflow, nodeId, key, value);
                }
            }
        }

        return workflow;
    }

    async processResult(result: { data: Buffer; mimeType: string }): Promise<Output> {
        return this.resultMapper(result);
    }
}
