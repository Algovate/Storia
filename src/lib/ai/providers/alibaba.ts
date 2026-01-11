/**
 * Alibaba Cloud AI Provider
 * 
 * Supports Qwen text models and Qwen3-TTS-Flash
 */

import { AIProvider, GenerateContentParams, UnifiedResponse } from "./types";
import type {
    QwenMessage,
    QwenRequest,
    QwenResponse,
    QwenTTSParams,
    QwenTTSResponse,
    QwenTTSApiResponse,
    AlibabaTextConfig,
    AlibabaTTSConfig,
} from "./alibaba/types";

export class AlibabaProvider implements AIProvider {
    id = "alibaba";
    private apiKey: string;
    private textConfig!: AlibabaTextConfig;
    private ttsConfig!: AlibabaTTSConfig | null;

    constructor(apiKey?: string) {
        this.apiKey = apiKey || process.env.ALIBABA_API_KEY || "";
        this.loadConfig();
    }

    /**
     * Load configuration from providers.yaml
     */
    private async loadConfigAsync(): Promise<void> {
        try {
            const { getProvidersConfig } = await import("@/lib/config/server");
            const providersConfig = getProvidersConfig();

            this.textConfig = providersConfig.alibaba?.text || {
                api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
            };

            this.ttsConfig = providersConfig.alibaba?.tts || null;
        } catch (error) {
            // Fallback to defaults
            this.textConfig = {
                api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
            };
            this.ttsConfig = null;
        }
    }

    /**
     * Load configuration from providers.yaml (sync fallback)
     */
    private loadConfig(): void {
        try {
            // Use require only in Node.js context
            if (typeof window === "undefined") {
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                const { getProvidersConfig } = require("@/lib/config/server");
                const providersConfig = getProvidersConfig();

                this.textConfig = providersConfig.alibaba?.text || {
                    api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
                };

                this.ttsConfig = providersConfig.alibaba?.tts || null;
                return;
            }
        } catch (error) {
            // Fall through to defaults
        }

        // Fallback to defaults
        this.textConfig = {
            api_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
        };
        this.ttsConfig = null;
    }

    // ========================================================================
    // Text Generation
    // ========================================================================

    async generateContent(params: GenerateContentParams): Promise<UnifiedResponse> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required. Set ALIBABA_API_KEY environment variable.");
        }

        try {
            const messages = this.convertToQwenMessages(params.contents);

            const requestBody: QwenRequest = {
                model: params.model,
                messages,
                temperature: params.config?.temperature || 0.7,
                max_tokens: params.config?.maxOutputTokens || 4096,
                stream: false,
            };

            const response = await fetch(`${this.textConfig.api_url}/chat/completions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Alibaba API Error: ${response.status} - ${errorText}`);
            }

            const data: QwenResponse = await response.json();

            return {
                text: data.choices[0]?.message?.content || "",
                candidates: data.choices.map(choice => ({
                    content: { parts: [{ text: choice.message.content }] },
                    finishReason: choice.finish_reason,
                })),
                usageMetadata: {
                    promptTokenCount: data.usage.prompt_tokens,
                    candidatesTokenCount: data.usage.completion_tokens,
                    totalTokenCount: data.usage.total_tokens,
                },
            };
        } catch (error) {
            console.error("[AlibabaProvider] generateContent Error:", error);
            throw error;
        }
    }

    private convertToQwenMessages(contents: any[]): QwenMessage[] {
        const messages: QwenMessage[] = [];

        for (const content of contents) {
            if (!content.parts) continue;

            const textParts = content.parts
                .filter((part: any) => typeof part === "string" || part.text)
                .map((part: any) => (typeof part === "string" ? part : part.text));

            if (textParts.length === 0) continue;

            const role = content.role === "model" ? "assistant" : (content.role || "user");
            messages.push({
                role: role as "system" | "user" | "assistant",
                content: textParts.join("\n"),
            });
        }

        return messages;
    }

    // ========================================================================
    // Text-to-Speech
    // ========================================================================

    async synthesizeSpeech(params: QwenTTSParams): Promise<QwenTTSResponse> {
        if (!this.apiKey) {
            throw new Error("Alibaba API Key is required. Set ALIBABA_API_KEY environment variable.");
        }

        const ttsUrl = "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";
        const format = params.format || this.ttsConfig?.default_format || "mp3";

        const requestBody = {
            model: params.model,
            input: {
                text: params.text,
            },
            parameters: {
                voice: params.voice || "zhixiaobai",
                format: format,
                sample_rate: this.ttsConfig?.default_sample_rate || 24000,
                ...(params.speed && { speed: params.speed }),
                ...(params.pitch && { pitch: params.pitch }),
                ...(params.volume && { volume: params.volume }),
            },
        };

        try {
            const response = await fetch(ttsUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify(requestBody),
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`TTS API Error: ${response.status} - ${errorText}`);
            }

            const data: QwenTTSApiResponse = await response.json();

            // Get audio URL from sync mode response
            const audioUrl = data.output?.audio?.url;

            if (!audioUrl) {
                throw new Error("No audio URL returned from API");
            }

            // Download audio
            const audioResponse = await fetch(audioUrl);
            if (!audioResponse.ok) {
                throw new Error(`Audio download failed: ${audioResponse.status}`);
            }

            const arrayBuffer = await audioResponse.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);

            return {
                audio: buffer,
                format: format,
            };
        } catch (error) {
            console.error("[AlibabaProvider] synthesizeSpeech Error:", error);
            throw error;
        }
    }
}
