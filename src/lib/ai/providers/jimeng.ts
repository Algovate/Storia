import { getProvidersConfig } from "@/lib/config/server";
import type {
    AIProvider,
    GenerateContentParams,
    ImageGenerationInput,
    ImageGenerationOutput,
    UnifiedResponse,
    VideoGenerationInput,
    VideoGenerationOutput,
} from "./types";

type JimengResponseRow = {
    url?: string;
    b64_json?: string;
};

type JimengResponse = {
    code?: number;
    message?: string;
    data?: JimengResponseRow[];
};

const DEFAULT_TIMEOUT_MS = 300000;
const DEFAULT_IMAGE_CONFIG = {
    generations_api_url: "http://127.0.0.1:5100/v1/images/generations",
    compositions_api_url: "http://127.0.0.1:5100/v1/images/compositions",
    default_resolution: "2k",
    default_aspect_ratio: "1:1",
    default_region: "cn",
    timeout_ms: DEFAULT_TIMEOUT_MS,
} as const;
const DEFAULT_VIDEO_CONFIG = {
    api_url: "http://127.0.0.1:5100/v1/videos/generations",
    default_resolution: "720p",
    default_duration: 5,
    default_aspect_ratio: "16:9",
    default_region: "cn",
    timeout_ms: DEFAULT_TIMEOUT_MS,
} as const;

export class JimengProvider implements AIProvider {
    id = "jimeng";

    async generateContent(_params: GenerateContentParams): Promise<UnifiedResponse> {
        throw new Error("JimengProvider does not support text generation");
    }

    async generateVideo(input: VideoGenerationInput): Promise<VideoGenerationOutput> {
        const { debug, error: logError } = await import("@/lib/cli/utils/logger").catch(() => ({
            debug: () => { },
            error: () => { },
        }));

        const cfg = this.getVideoConfig();
        const modelId = input.modelOverride || "jimeng-video-3.0";
        const timeoutMs = cfg.timeout_ms ?? DEFAULT_TIMEOUT_MS;
        return this.withTimeout(timeoutMs, async (signal) => {
            const payload: Record<string, unknown> = {
                prompt: input.prompt || "",
                model: modelId,
                duration: input.duration ?? cfg.default_duration ?? 5,
                resolution: input.resolution ?? cfg.default_resolution ?? "720p",
                ratio: input.aspectRatio ?? cfg.default_aspect_ratio ?? "16:9",
                response_format: "url",
            };

            const filePaths = [input.startFrame || input.image, input.endFrame].filter(
                (value): value is string => typeof value === "string" && value.length > 0
            );
            if (filePaths.length > 0) {
                payload.file_paths = filePaths.slice(0, 2);
            }

            const headers = this.createHeaders(cfg.default_region, true);

            debug(`[JimengProvider] generateVideo with model: ${modelId}`);

            const response = await fetch(cfg.api_url, {
                method: "POST",
                headers,
                body: JSON.stringify(payload),
                signal,
            });

            const { raw, parsed } = await this.parseJsonResponse(response);
            this.assertSuccessResponse(response, raw, parsed);

            const row = Array.isArray(parsed?.data) ? parsed!.data![0] : undefined;
            const videoUrl = row?.url;
            const b64 = row?.b64_json;

            if (videoUrl && videoUrl.length > 0) {
                return {
                    videoData: videoUrl,
                    mimeType: "video/mp4",
                    debug: {
                        provider: "jimeng",
                        request: payload,
                        response: parsed || { raw },
                    },
                };
            }

            if (b64 && b64.length > 0) {
                return {
                    videoData: b64,
                    mimeType: "video/mp4",
                    debug: {
                        provider: "jimeng",
                        request: payload,
                        response: parsed || { raw },
                    },
                };
            }

            throw new Error("Jimeng API returned no video url");
        }).catch((error) => {
            const errorMsg = error instanceof Error ? error.message : String(error);
            logError(`[JimengProvider] Video generation failed: ${errorMsg}`);
            throw error;
        });
    }

    async generateImage(input: ImageGenerationInput): Promise<ImageGenerationOutput> {
        const cfg = this.getImageConfig();
        const modelId = input.modelOverride || "jimeng-4.5";
        const timeoutMs = cfg.timeout_ms ?? DEFAULT_TIMEOUT_MS;
        return this.withTimeout(timeoutMs, async (signal) => {
            const hasReferences = !!input.referenceImages && input.referenceImages.length > 0;
            const endpoint = hasReferences ? cfg.compositions_api_url : cfg.generations_api_url;
            const headers = this.createHeaders(cfg.default_region, false);

            const ratio = input.aspectRatio || "1:1";
            const resolution = this.normalizeImageResolution(input.resolution) || cfg.default_resolution || "2k";

            let response: Response;
            if (!hasReferences) {
                headers["Content-Type"] = "application/json";
                const payload = {
                    prompt: input.prompt || "",
                    model: modelId,
                    ratio,
                    resolution,
                    response_format: "url",
                };
                response = await fetch(endpoint, {
                    method: "POST",
                    headers,
                    body: JSON.stringify(payload),
                    signal,
                });
            } else {
                const form = new FormData();
                form.append("prompt", input.prompt || "");
                form.append("model", modelId);
                form.append("ratio", ratio);
                form.append("resolution", resolution);
                form.append("response_format", "url");

                const refs = input.referenceImages!.slice(0, 10);
                for (let i = 0; i < refs.length; i++) {
                    const ref = refs[i];
                    const blob = await this.resolveReferenceImageToBlob(ref.data, ref.mimeType);
                    form.append("images", blob, `ref_${i}.${this.getFileExtFromMime(blob.type)}`);
                }

                response = await fetch(endpoint, {
                    method: "POST",
                    headers,
                    body: form,
                    signal,
                });
            }

            const { raw, parsed } = await this.parseJsonResponse(response);
            this.assertSuccessResponse(response, raw, parsed);

            const rows = Array.isArray(parsed?.data) ? parsed!.data! : [];
            if (rows.length === 0) {
                throw new Error("Jimeng API returned no image result");
            }

            const normalizedImages: Array<{ imageData: string; mimeType?: string }> = [];
            for (const row of rows) {
                if (row.b64_json && row.b64_json.length > 0) {
                    normalizedImages.push({
                        imageData: row.b64_json,
                        mimeType: "image/png",
                    });
                    continue;
                }

                if (row.url && row.url.length > 0) {
                    const imgRes = await fetch(row.url, { signal });
                    if (!imgRes.ok) {
                        throw new Error(`Failed to fetch generated image: ${imgRes.status}`);
                    }
                    const ab = await imgRes.arrayBuffer();
                    const mimeType = imgRes.headers.get("content-type") || "image/png";
                    normalizedImages.push({
                        imageData: Buffer.from(ab).toString("base64"),
                        mimeType,
                    });
                }
            }

            if (normalizedImages.length === 0) {
                throw new Error("Jimeng API returned no image data");
            }

            return {
                imageData: normalizedImages[0].imageData,
                mimeType: normalizedImages[0].mimeType || "image/png",
                images: normalizedImages,
            };
        });
    }

    private getVideoConfig() {
        const providersConfig = getProvidersConfig();
        return providersConfig.jimeng?.video || DEFAULT_VIDEO_CONFIG;
    }

    private getImageConfig() {
        const providersConfig = getProvidersConfig();
        return providersConfig.jimeng?.image || DEFAULT_IMAGE_CONFIG;
    }

    private normalizeImageResolution(resolution?: string): "1k" | "2k" | "4k" | undefined {
        if (!resolution) return undefined;
        const normalized = resolution.toLowerCase();
        if (normalized === "1k" || normalized === "2k" || normalized === "4k") {
            return normalized;
        }
        return undefined;
    }

    private async resolveReferenceImageToBlob(data: string, mimeType?: string): Promise<Blob> {
        if (data.startsWith("data:")) {
            const m = data.match(/^data:([^;]+);base64,(.*)$/);
            if (!m) throw new Error("Invalid data URI reference image");
            const type = m[1] || mimeType || "image/png";
            const b64 = m[2] || "";
            return new Blob([Buffer.from(b64, "base64")], { type });
        }

        if (data.startsWith("http://") || data.startsWith("https://")) {
            const response = await fetch(data);
            if (!response.ok) {
                throw new Error(`Failed to fetch reference image: ${response.status}`);
            }
            const ab = await response.arrayBuffer();
            return new Blob([ab], {
                type: response.headers.get("content-type") || mimeType || "image/png",
            });
        }

        if (data.startsWith("/")) {
            const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
            const base64 = await loadPublicImageAsBase64(data);
            if (!base64) {
                throw new Error(`Failed to load public reference image: ${data}`);
            }
            return new Blob([Buffer.from(base64, "base64")], { type: mimeType || "image/png" });
        }

        return new Blob([Buffer.from(data, "base64")], { type: mimeType || "image/png" });
    }

    private getFileExtFromMime(mimeType?: string): string {
        if (!mimeType) return "png";
        if (mimeType.includes("jpeg")) return "jpg";
        if (mimeType.includes("webp")) return "webp";
        if (mimeType.includes("gif")) return "gif";
        return "png";
    }

    private createHeaders(defaultRegion?: string, withJsonContentType: boolean = false): Record<string, string> {
        const headers: Record<string, string> = {};
        const region = process.env.JIMENG_REGION || defaultRegion;
        const token = process.env.JIMENG_API_KEY;

        if (withJsonContentType) {
            headers["Content-Type"] = "application/json";
        }
        if (token && token.trim().length > 0) {
            headers.Authorization = `Bearer ${token.trim()}`;
        }
        if (region && region.trim().length > 0) {
            headers["X-Region"] = region.trim();
        }
        return headers;
    }

    private async parseJsonResponse(response: Response): Promise<{ raw: string; parsed: JimengResponse | null }> {
        const raw = await response.text();
        let parsed: JimengResponse | null = null;
        try {
            parsed = raw ? (JSON.parse(raw) as JimengResponse) : null;
        } catch {
            parsed = null;
        }
        return { raw, parsed };
    }

    private assertSuccessResponse(response: Response, raw: string, parsed: JimengResponse | null): void {
        if (!response.ok) {
            const errorMsg = parsed?.message || raw || `HTTP ${response.status}`;
            throw new Error(`Jimeng API error: ${response.status} - ${errorMsg}`);
        }
        if (parsed?.code !== undefined && parsed.code !== 0) {
            throw new Error(`Jimeng API error(${parsed.code}): ${parsed.message || "Unknown error"}`);
        }
    }

    private async withTimeout<T>(timeoutMs: number, fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await fn(controller.signal);
        } finally {
            clearTimeout(timer);
        }
    }
}
