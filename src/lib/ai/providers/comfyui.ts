
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, ImageEditInput, VideoGenerationInput, VideoGenerationOutput } from "./types";
import { ComfyUIClient } from "./comfyui/client";

export class ComfyUIProvider implements AIProvider {
    id = "comfyui";
    private client: ComfyUIClient;

    constructor(serverAddress: string = "24.124.32.70:33703") {
        this.client = new ComfyUIClient(serverAddress);
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("ComfyUI provider does not support text generation");
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        // Dynamic imports to avoid bundling node modules in client
        const fs = await import('fs');
        const path = await import('path');

        // Determine workflow based on model ID
        const modelId = input.modelOverride || "qwen-image-2512";

        if (modelId !== "qwen-image-2512") {
            throw new Error(`ComfyUI provider: Unsupported model ID '${modelId}'`);
        }

        // Load workflow template
        const workflowPath = path.join(process.cwd(), 'config', 'workflows', 'comfyui', 'qwen-image-2512.json');

        if (!fs.existsSync(workflowPath)) {
            throw new Error(`Workflow file not found at ${workflowPath}`);
        }

        const workflowRaw = fs.readFileSync(workflowPath, 'utf-8');
        const workflow = JSON.parse(workflowRaw);

        // Patch Workflow
        // Node 91: Prompt Text (PrimitiveStringMultiline)
        if (workflow["91"] && workflow["91"].inputs) {
            workflow["91"].inputs.value = input.prompt;
        } else {
            console.warn("ComfyUI Provider: Could not find Node 91 (Prompt) to patch.");
        }

        // Node 86:3: KSampler (Seed) - Randomize
        if (workflow["86:3"] && workflow["86:3"].inputs) {
            workflow["86:3"].inputs.seed = Math.floor(Math.random() * 1000000000000);
        }

        // Handle Aspect Ratio / Resolution if needed
        if (input.size || input.resolution || input.aspectRatio) {
            let width = 1280;
            let height = 720;

            // Very basic mapping for demonstration
            if (input.aspectRatio === "1:1") { width = 1024; height = 1024; }
            else if (input.aspectRatio === "16:9") { width = 1280; height = 720; }
            else if (input.aspectRatio === "9:16") { width = 720; height = 1280; }
            else if (input.resolution === "1K") { width = 1024; height = 1024; }

            // Override if specific size provided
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

        // Execute via Client
        try {
            const imageData = await this.client.executeWorkflow(workflow);
            return {
                imageData: imageData.toString('base64'),
                mimeType: "image/png"
            };
        } catch (error: any) {
            console.error("ComfyUI Execution Failed:", error);
            throw new Error(`ComfyUI generation failed: ${error.message}`);
        }
    }

    // Support optional video/edit interfaces if we expand later
    async editImage(input: ImageEditInput): Promise<ImageGenerationOutput> {
        throw new Error("ComfyUI provider does not support image editing yet");
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        throw new Error("ComfyUI provider video generation not yet implemented via this adapter");
    }
}
