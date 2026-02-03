import axios from 'axios';
import { ExecutionResult } from './types';

// Define minimal types for ComfyUI response/history
interface ComfyUIPromptResponse {
    prompt_id: string;
    number: number;
    node_errors: any;
}

interface ComfyUIHistory {
    [promptId: string]: {
        outputs: {
            [nodeId: string]: {
                images: Array<{
                    filename: string;
                    subfolder: string;
                    type: string;
                }>;
                videos: Array<{
                    filename: string;
                    subfolder: string;
                    type: string;
                }>;
                gifs: Array<{
                    filename: string;
                    subfolder: string;
                    type: string;
                }>;
            };
        };
        status: {
            status_str: string;
            completed: boolean;
            messages: any[];
        };
    };
}



export class ComfyUIClient {
    private serverAddress: string;
    private clientId: string;

    constructor(serverAddress: string) {
        this.serverAddress = serverAddress;
        this.clientId = 'comfyui-client-' + Math.floor(Math.random() * 10000000);
    }

    private get httpUrl() {
        return `http://${this.serverAddress}`;
    }

    private get wsUrl() {
        return `ws://${this.serverAddress}/ws?clientId=${this.clientId}`;
    }

    /**
     * Executes a workflow and waits for the result image/video.
     */
    async executeWorkflow(workflow: any): Promise<ExecutionResult> {
        // Dynamic import for ws to avoid bundling issues
        const WebSocket = (await import('ws')).default;

        return new Promise((resolve, reject) => {
            const ws = new WebSocket(this.wsUrl);
            let promptId: string | null = null;

            // Timeout after 10 minutes (videos take longer)
            const timeout = setTimeout(() => {
                ws.close();
                reject(new Error("ComfyUI Execution Timeout (10m)"));
            }, 10 * 60 * 1000);

            ws.on('open', async () => {
                try {
                    // Queue Prompt
                    const response = await axios.post<ComfyUIPromptResponse>(`${this.httpUrl}/prompt`, {
                        prompt: workflow,
                        client_id: this.clientId
                    });

                    if (response.data.node_errors && Object.keys(response.data.node_errors).length > 0) {
                        throw new Error(`Workflow validation failed: ${JSON.stringify(response.data.node_errors)}`);
                    }

                    promptId = response.data.prompt_id;
                    console.log(`[ComfyUI] Queued prompt: ${promptId}`);
                    // Note: We stay connected to listen for 'execution_success'

                } catch (err) {
                    clearTimeout(timeout);
                    ws.close();
                    reject(err);
                }
            });

            ws.on('message', async (data: any) => {
                try {
                    if (typeof data !== 'string' && !Buffer.isBuffer(data)) return;
                    const messageStr = data.toString();
                    if (!messageStr.startsWith('{')) return;

                    const message = JSON.parse(messageStr);

                    // Only log errors and completion for cleaner output
                    if (message.type === 'execution_error') {
                        console.error(`[ComfyUI] Execution error`, message.data);
                    }

                    // Handle execution errors
                    if (message.type === 'execution_error' && message.data.prompt_id === promptId) {
                        console.error(`[ComfyUI] Execution error for ${promptId}:`, JSON.stringify(message.data, null, 2));
                        clearTimeout(timeout);
                        ws.close();
                        reject(new Error(`ComfyUI execution failed: ${JSON.stringify(message.data.exception_message || message.data)}`));
                        return;
                    }

                    if (message.type === 'execution_success' && message.data.prompt_id === promptId) {
                        console.log(`[ComfyUI] ✓ Completed`);
                        clearTimeout(timeout);
                        ws.close();

                        try {
                            const result = await this.fetchResult(promptId!);
                            resolve(result);
                        } catch (fetchErr) {
                            console.error(`[ComfyUI] Failed to fetch result for ${promptId}:`, fetchErr);
                            reject(fetchErr);
                        }
                    }
                } catch (e) {
                    // Log parse errors for debugging
                    console.warn('[ComfyUI] Failed to parse WebSocket message:', e);
                }
            });

            ws.on('error', (err: any) => {
                clearTimeout(timeout);
                reject(new Error(`WebSocket error: ${err.message}`));
            });
        });
    }

    /**
     * Fetches the generated image/video from history for a given promptId.
     */
    async fetchResult(promptId: string): Promise<ExecutionResult> {
        const historyRes = await axios.get<ComfyUIHistory>(`${this.httpUrl}/history/${promptId}`);
        const history = historyRes.data[promptId];

        if (!history || !history.outputs) {
            throw new Error(`No history found for prompt ${promptId}`);
        }

        // Search for the first image/video output
        for (const nodeId in history.outputs) {
            const output = history.outputs[nodeId];

            // Check for images
            if (output.images && output.images.length > 0) {
                const img = output.images[0];
                const viewUrl = `${this.httpUrl}/view?filename=${img.filename}&subfolder=${img.subfolder}&type=${img.type}`;
                const res = await axios.get(viewUrl, { responseType: 'arraybuffer' });
                return {
                    data: Buffer.from(res.data),
                    mimeType: this.guessMimeType(img.filename, 'image/png')
                };
            }

            // Check for videos
            if (output.videos && output.videos.length > 0) {
                const vid = output.videos[0];
                const viewUrl = `${this.httpUrl}/view?filename=${vid.filename}&subfolder=${vid.subfolder}&type=${vid.type}`;
                const res = await axios.get(viewUrl, { responseType: 'arraybuffer' });
                return {
                    data: Buffer.from(res.data),
                    mimeType: this.guessMimeType(vid.filename, 'video/mp4')
                };
            }

            // Check for GIFs
            if (output.gifs && output.gifs.length > 0) {
                const gif = output.gifs[0];
                const viewUrl = `${this.httpUrl}/view?filename=${gif.filename}&subfolder=${gif.subfolder}&type=${gif.type}`;
                const res = await axios.get(viewUrl, { responseType: 'arraybuffer' });
                return {
                    data: Buffer.from(res.data),
                    mimeType: 'image/gif'
                };
            }
        }

        throw new Error("No output images/videos found in workflow history");
    }

    private guessMimeType(filename: string, defaultType: string): string {
        if (filename.endsWith('.png')) return 'image/png';
        if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) return 'image/jpeg';
        if (filename.endsWith('.webp')) return 'image/webp';
        if (filename.endsWith('.mp4')) return 'video/mp4';
        if (filename.endsWith('.webm')) return 'video/webm';
        if (filename.endsWith('.gif')) return 'image/gif';
        return defaultType;
    }


    /**
     * Helper to process input source (URL or Base64) to buffer and upload it.
     */
    async uploadAsset(source: string, filename: string): Promise<any> {
        let buffer: Buffer;
        if (source.startsWith('http')) {
            const res = await axios.get(source, { responseType: 'arraybuffer' });
            buffer = Buffer.from(res.data);
        } else {
            // Handle data URI scheme if present
            const base64Data = source.replace(/^data:\w+\/\w+;base64,/, "");
            buffer = Buffer.from(base64Data, 'base64');
        }
        return this.uploadImage(buffer, filename);
    }

    /**
     * Uploads an image buffer to ComfyUI input directory.
     * Useful for img2img workflows.
     */
    async uploadImage(imageBuffer: Buffer, filename: string): Promise<any> {
        const FormData = (await import('form-data')).default;
        const form = new FormData();
        form.append('image', imageBuffer, filename);
        form.append('type', 'input');
        form.append('overwrite', 'true');

        const res = await axios.post(`${this.httpUrl}/upload/image`, form, {
            headers: form.getHeaders(),
        });

        return res.data;
    }
}
