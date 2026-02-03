import { ComfyBaseWorkflow } from "./common";
import { UniversalWorkflowNodeMapping, CommonGenerationInput, ResultMapper, ExecutionResult, WorkflowContext } from "../types";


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
        this.patchFrameCount(workflow, input);
        await this.patchInputImages(workflow, input, context);
        this.patchControlNet(workflow, input);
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

    private patchFrameCount(workflow: any, input: Input) {
        if (this.mapping.frameCountNodeId && input.duration) {
            // Assume 16 FPS if not specified, or derive from input if available
            // But usually input.duration is in seconds.
            // Let's assume standard ComfyUI workflow uses FPS=16 for Wan.
            // If input.frames is provided, use it directly.

            let frames = 81; // Default
            if (input.frames) {
                frames = input.frames;
            } else if (input.duration) {
                // Map duration to frames. Default wan is 16fps.
                frames = Math.round(input.duration * 16) + 1;
            }

            this.patchNodeInput(
                workflow,
                this.mapping.frameCountNodeId,
                this.mapping.frameCountInputKey || "length",
                frames
            );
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
                // If no end frame provided, disconnect the end image node from the workflow
                // This prevents the workflow from failing due to a missing default file on the loading node
                this.disconnectNode(workflow, this.mapping.endImageNodeId);
            }
        }
    }

    private disconnectNode(workflow: any, targetNodeId: string) {
        for (const nodeId in workflow) {
            const inputs = workflow[nodeId].inputs;
            if (inputs) {
                for (const inputKey in inputs) {
                    const value = inputs[inputKey];
                    // Check if value is a connection array [targetNodeId, slot_index]
                    if (Array.isArray(value) && value.length === 2 && String(value[0]) === String(targetNodeId)) {
                        delete inputs[inputKey];
                        // console.log(`[ConfigurableComfyWorkflow] Disconnected ${targetNodeId} from ${nodeId}.${inputKey}`);
                    }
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

    private patchControlNet(workflow: any, input: Input) {
        if (this.mapping.controlNetStrengthNodeId && input.controlNetStrength !== undefined) {
            this.patchNodeInput(
                workflow,
                this.mapping.controlNetStrengthNodeId,
                this.mapping.controlNetStrengthInputKey || "strength",
                input.controlNetStrength
            );
        }
    }

    async processResult(result: ExecutionResult): Promise<Output> {
        return this.resultMapper(result);
    }
}
