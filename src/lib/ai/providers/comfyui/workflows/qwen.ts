
import { ComfyBaseWorkflow } from "./common";
import { WorkflowContext } from "./base";
import { ImageGenerationInput, ImageGenerationOutput } from "../../types";

export class QwenImageWorkflow extends ComfyBaseWorkflow<ImageGenerationInput, ImageGenerationOutput> {
    workflowPath = 'config/workflows/comfyui/qwen-image-2512.json';

    async prepare(input: ImageGenerationInput, context: WorkflowContext): Promise<any> {
        const workflow = await this.loadWorkflowJson();

        // 1. Patch Prompt (Node 91: PrimitiveStringMultiline)
        this.patchNodeInput(workflow, "91", "value", input.prompt);

        // 2. Patch Random Seed (Node 86:3: KSampler)
        this.patchNodeInput(workflow, "86:3", "seed", this.generateSeed());

        // 3. Patch Model Filename (Node 86:37: UNETLoader)
        this.patchNodeInput(workflow, "86:37", "unet_name", "qwen_image_edit_2509_fp8_e4m3fn.safetensors");

        // 4. Handle Resolution/Aspect Ratio (Node 86:58: EmptySD3LatentImage)
        // Qwen uses 1024 as base
        const { width, height } = this.getResolution(input, 1024);

        this.patchNodeInput(workflow, "86:58", "width", width);
        this.patchNodeInput(workflow, "86:58", "height", height);

        return workflow;
    }

    async processResult(result: { data: Buffer; mimeType: string }): Promise<ImageGenerationOutput> {
        return {
            imageData: result.data.toString('base64'),
            mimeType: result.mimeType || "image/png"
        };
    }
}
