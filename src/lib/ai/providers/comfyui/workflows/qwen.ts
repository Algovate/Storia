
import { ComfyUIWorkflow, WorkflowContext } from "./base";
import { ImageGenerationInput, ImageGenerationOutput } from "../../types";

export class QwenImageWorkflow extends ComfyUIWorkflow<ImageGenerationInput, ImageGenerationOutput> {
    workflowPath = 'config/workflows/comfyui/qwen-image-2512.json';

    async prepare(input: ImageGenerationInput, context: WorkflowContext): Promise<any> {
        // Dynamic imports
        const fs = await import('fs');
        const path = await import('path');

        const fullPath = path.join(process.cwd(), this.workflowPath);
        if (!fs.existsSync(fullPath)) {
            throw new Error(`Workflow file not found at ${fullPath}`);
        }

        const workflowRaw = fs.readFileSync(fullPath, 'utf-8');
        const workflow = JSON.parse(workflowRaw);

        // Patch Workflow
        // Node 91: Prompt Text
        if (workflow["91"] && workflow["91"].inputs) {
            workflow["91"].inputs.value = input.prompt;
        }

        // Node 86:3: KSampler (Seed)
        if (workflow["86:3"] && workflow["86:3"].inputs) {
            workflow["86:3"].inputs.seed = Math.floor(Math.random() * 1000000000000);
        }

        // Patch Model Filename (Node 86:37 UNETLoader)
        if (workflow["86:37"] && workflow["86:37"].inputs) {
            workflow["86:37"].inputs.unet_name = "qwen_image_edit_2509_fp8_e4m3fn.safetensors";
        }

        // Handle Resolution/Aspect Ratio
        if (input.size || input.resolution || input.aspectRatio) {
            let width = 1280;
            let height = 720;

            if (input.aspectRatio === "1:1") { width = 1024; height = 1024; }
            else if (input.aspectRatio === "16:9") { width = 1280; height = 720; }
            else if (input.aspectRatio === "9:16") { width = 720; height = 1280; }
            else if (input.resolution === "1K") { width = 1024; height = 1024; }

            if (input.size) {
                const [w, h] = input.size.split('x').map(Number);
                if (!isNaN(w) && !isNaN(h)) {
                    width = w;
                    height = h;
                }
            }

            if (workflow["86:58"] && workflow["86:58"].inputs) {
                workflow["86:58"].inputs.width = width;
                workflow["86:58"].inputs.height = height;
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
