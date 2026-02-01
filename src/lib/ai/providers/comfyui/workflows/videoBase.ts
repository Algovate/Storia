
import { ComfyBaseWorkflow } from "./common";
import { VideoGenerationInput, VideoGenerationOutput } from "../../types";

export abstract class ComfyVideoWorkflow extends ComfyBaseWorkflow<VideoGenerationInput, VideoGenerationOutput> {

    async processResult(result: { data: Buffer; mimeType: string }): Promise<VideoGenerationOutput> {
        return {
            videoData: result.data.toString('base64'),
            mimeType: result.mimeType || "video/mp4"
        };
    }
}
