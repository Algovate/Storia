
import { ComfyVideoWorkflow } from "./videoBase";
import { WorkflowContext } from "./base";
import { VideoGenerationInput } from "../../types";

export interface WorkflowNodeMapping {
    promptNodeId: string;
    promptInputKey?: string; // Default: 'text'
    seedNodeIds: string[];
    seedInputKey?: string; // Default 'noise_seed' or 'seed'

    // Resolution Control
    resolutionNodeId: string;
    widthInputKey?: string; // Default 'width'
    heightInputKey?: string; // Default 'height'

    // Inputs
    startImageNodeId: string;
    startImageInputKey?: string; // Default 'image'

    endImageNodeId?: string;
    endImageInputKey?: string; // Default 'image'
}

export abstract class ConfigurableComfyVideoWorkflow extends ComfyVideoWorkflow {
    abstract mapping: WorkflowNodeMapping;

    async prepare(input: VideoGenerationInput, context: WorkflowContext): Promise<any> {
        const workflow = await this.loadWorkflowJson();

        // 1. Patch Prompt
        if (this.mapping.promptNodeId) {
            this.patchNodeInput(workflow, this.mapping.promptNodeId, this.mapping.promptInputKey || "text", input.prompt);
        }

        // 2. Patch Random Seed
        const seed = this.generateSeed();
        for (const seedId of this.mapping.seedNodeIds) {
            // Try to be smart about seed key valid for KSampler vs others if not specified
            // But defaulting to supplied key or 'noise_seed' is safer.
            // Let's use priority: specified -> try 'seed' (generic) -> try 'noise_seed' (KSampler) if we check node type? 
            // To be simple, let's assume 'noise_seed' as default as it's common in KSampler, or 'seed' in others. 
            // Actually, different nodes use different keys. 
            // Let's rely on the subclass to specify if it's weird, but 'seed' is safe default for generic, 'noise_seed' for KSampler.
            // Detailed implementation:
            // If seedInputKey is provided, use it.
            // If not, check if node inputs has 'seed', use it. Else 'noise_seed'.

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

        // 3. Handle Resolution
        const { width, height } = this.getResolution(input);
        if (this.mapping.resolutionNodeId) {
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.widthInputKey || "width", width);
            this.patchNodeInput(workflow, this.mapping.resolutionNodeId, this.mapping.heightInputKey || "height", height);
        }

        // 4. Handle Input Image (Start Frame)
        const startImageSrc = input.startFrame || input.image;
        if (!startImageSrc) {
            throw new Error(`This workflow requires a start frame (or 'image').`);
        }

        const startFilename = await this.uploadImage(context, startImageSrc, "upload_start");
        this.patchNodeInput(workflow, this.mapping.startImageNodeId, this.mapping.startImageInputKey || "image", startFilename);

        // 5. Handle End Frame (Optional)
        if (this.mapping.endImageNodeId) {
            if (input.endFrame) {
                console.log(`[ConfigurableComfyVideoWorkflow] Uploading end frame...`);
                const endFilename = await this.uploadImage(context, input.endFrame, "upload_end");
                this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", endFilename);
            } else {
                // Fallback to start image if typical interpolator logic, or just don't set?
                // Existing Wan logic fell back to start image. Let's keep that behavior if endImageNodeId is defined.
                this.patchNodeInput(workflow, this.mapping.endImageNodeId, this.mapping.endImageInputKey || "image", startFilename);
            }
        }

        return workflow;
    }
}
