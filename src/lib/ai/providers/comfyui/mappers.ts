import { ImageGenerationOutput, VideoGenerationOutput } from "../types";
import { ExecutionResult } from "./types";

export const imageResultMapper = (result: ExecutionResult): ImageGenerationOutput => ({
    imageData: result.data.toString('base64'),
    mimeType: result.mimeType || "image/png"
});

export const videoResultMapper = (result: ExecutionResult): VideoGenerationOutput => ({
    videoData: result.data.toString('base64'),
    mimeType: result.mimeType || "video/mp4"
});
