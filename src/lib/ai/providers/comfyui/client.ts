
import axios from 'axios';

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
     * Executes a workflow and waits for the result image.
     * Currently assumes the workflow generates at least one image.
     */
    async executeWorkflow(workflow: any): Promise<Buffer> {
        // Dynamic import for ws to avoid bundling issues
        const WebSocket = (await import('ws')).default;

        return new Promise((resolve, reject) => {
            const ws = new WebSocket(this.wsUrl);
            let promptId: string | null = null;

            // Timeout after 5 minutes
            const timeout = setTimeout(() => {
                ws.close();
                reject(new Error("ComfyUI Execution Timeout (5m)"));
            }, 5 * 60 * 1000);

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

                    if (message.type === 'execution_success' && message.data.prompt_id === promptId) {
                        console.log(`[ComfyUI] Execution success for ${promptId}`);
                        clearTimeout(timeout);
                        ws.close();

                        try {
                            const imageBuffer = await this.fetchResult(promptId!);
                            resolve(imageBuffer);
                        } catch (fetchErr) {
                            reject(fetchErr);
                        }
                    }
                } catch (e) {
                    // Ignore parse errors for non-JSON messages
                }
            });

            ws.on('error', (err: any) => {
                clearTimeout(timeout);
                reject(new Error(`WebSocket error: ${err.message}`));
            });
        });
    }

    /**
     * Fetches the generated image from history for a given promptId.
     */
    async fetchResult(promptId: string): Promise<Buffer> {
        const historyRes = await axios.get<ComfyUIHistory>(`${this.httpUrl}/history/${promptId}`);
        const history = historyRes.data[promptId];

        if (!history || !history.outputs) {
            throw new Error(`No history found for prompt ${promptId}`);
        }

        // Search for the first image output
        for (const nodeId in history.outputs) {
            const output = history.outputs[nodeId];
            if (output.images && output.images.length > 0) {
                const img = output.images[0];
                const viewUrl = `${this.httpUrl}/view?filename=${img.filename}&subfolder=${img.subfolder}&type=${img.type}`;

                const imgRes = await axios.get(viewUrl, { responseType: 'arraybuffer' });
                return Buffer.from(imgRes.data);
            }
        }

        throw new Error("No output images found in workflow history");
    }

    /**
     * Uploads an image to ComfyUI input directory.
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
