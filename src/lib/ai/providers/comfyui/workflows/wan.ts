
import { ComfyUIWorkflow, WorkflowContext } from "./base";
import { VideoGenerationInput, VideoGenerationOutput } from "../../types";

export class WanVideoWorkflow extends ComfyUIWorkflow<VideoGenerationInput, VideoGenerationOutput> {
    workflowPath = 'config/workflows/comfyui/video_wan2_2_14B_fun_inpaint.json';

    async prepare(input: VideoGenerationInput, context: WorkflowContext): Promise<any> {
        const fs = await import('fs');
        const path = await import('path');

        const fullPath = path.join(process.cwd(), this.workflowPath);
        if (!fs.existsSync(fullPath)) {
            throw new Error(`Workflow file not found at ${fullPath}`);
        }

        const workflowRaw = fs.readFileSync(fullPath, 'utf-8');
        const workflow = JSON.parse(workflowRaw);

        // 1. Patch Prompt (Node 99)
        if (workflow["99"] && workflow["99"].inputs) {
            workflow["99"].inputs.text = input.prompt;
        }

        // 2. Patch Random Seed
        const seed = Math.floor(Math.random() * 1000000000000);
        if (workflow["95"] && workflow["95"].inputs) workflow["95"].inputs.noise_seed = seed;
        if (workflow["96"] && workflow["96"].inputs) workflow["96"].inputs.noise_seed = seed;

        // 3. Handle Resolution
        let width = 720;
        let height = 720; // Default 1:1

        if (input.aspectRatio === "16:9") {
            width = 1280;
            height = 720;
        } else if (input.aspectRatio === "9:16") {
            width = 720;
            height = 1280;
        } else if (input.aspectRatio === "1:1") {
            width = 720;
            height = 720;
        }

        // Allow direct size override
        if (input.size) {
            const [w, h] = input.size.split("x").map(Number);
            if (!isNaN(w) && !isNaN(h)) {
                width = w;
                height = h;
            }
        }

        // Patch Node 111 (WanFunInpaintToVideo)
        if (workflow["111"] && workflow["111"].inputs) {
            workflow["111"].inputs.width = width;
            workflow["111"].inputs.height = height;
        }

        // 3. Handle Input Image (Start Frame)
        const startImageSrc = input.startFrame || input.image;
        if (!startImageSrc) {
            throw new Error("Wan Video 14B requires a start frame (or 'image').");
        }

        const startFilename = `upload_start_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`;
        const startUploadRes = await context.client.uploadAsset(startImageSrc, startFilename);

        if (workflow["110"] && workflow["110"].inputs) {
            workflow["110"].inputs.image = startUploadRes.name || startFilename;
        }

        // 4. Handle End Frame (Optional)
        let endFilename = startFilename;
        let endUploadRes = startUploadRes;

        if (input.endFrame) {
            endFilename = `upload_end_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`;
            console.log(`[WanVideoWorkflow] Uploading end frame...`);
            endUploadRes = await context.client.uploadAsset(input.endFrame, endFilename);
        }

        if (workflow["112"] && workflow["112"].inputs) {
            workflow["112"].inputs.image = endUploadRes.name || endFilename;
        }

        return workflow;
    }

    async processResult(result: { data: Buffer; mimeType: string }): Promise<VideoGenerationOutput> {
        return {
            videoData: result.data.toString('base64'),
            mimeType: result.mimeType || "video/mp4"
        };
    }
}
