
import { AIProvider, GenerateContentParams, UnifiedResponse, ImageGenerationInput, ImageGenerationOutput, ImageEditInput, VideoGenerationInput, VideoGenerationOutput } from "./types";
import { ComfyUIClient } from "./comfyui/client";
import { WorkflowRegistry } from "./comfyui/registry";

export class ComfyUIProvider implements AIProvider {
    id = "comfyui";
    private client: ComfyUIClient;
    private registry: WorkflowRegistry;

    constructor(serverAddress: string = "107.222.215.224:19978") {
        this.client = new ComfyUIClient(serverAddress);
        this.registry = WorkflowRegistry.getInstance();
    }

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("ComfyUI provider does not support text generation");
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        return this.execute(input.modelOverride || "qwen-image-2512", input);
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        return this.execute(input.modelOverride || "wan-video-14b", input);
    }

    private async execute<TInput, TOutput>(modelId: string, input: TInput): Promise<TOutput> {
        const workflow = this.registry.getWorkflow(modelId);

        if (!workflow) {
            throw new Error(`ComfyUI provider: Unsupported model ID '${modelId}'`);
        }

        const workflowJson = await workflow.prepare(input, { client: this.client });
        const result = await this.client.executeWorkflow(workflowJson);
        return workflow.processResult(result) as Promise<TOutput>;
    }

    async editImage(input: ImageEditInput): Promise<ImageGenerationOutput> {
        throw new Error("ComfyUI provider does not support image editing yet");
    }
}
