import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import axios from 'axios';

// Configuration
const SERVER_ADDRESS = '107.222.215.224:19978';
const CLIENT_ID = 'qwen-test-' + Math.floor(Math.random() * 10000000);
const WORKFLOW_PATH = path.join(__dirname, '../docs/image_qwen_Image_2512.json');
const OUTPUT_DIR = path.join(__dirname, '../output');

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

class ComfyUIClient {
    private serverAddress: string;
    private clientId: string;
    private ws: WebSocket | null = null;

    constructor(serverAddress: string, clientId: string) {
        this.serverAddress = serverAddress;
        this.clientId = clientId;
    }

    async connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            const url = `ws://${this.serverAddress}/ws?clientId=${this.clientId}`;
            console.log(`Connecting to WebSocket: ${url}`);
            this.ws = new WebSocket(url);

            this.ws.on('open', () => {
                console.log('WebSocket connected');
                resolve();
            });

            this.ws.on('error', (err: any) => {
                console.error('WebSocket error:', err);
                reject(err);
            });
        });
    }

    async queuePrompt(prompt: any): Promise<any> {
        const url = `http://${this.serverAddress}/prompt`;
        console.log(`Queueing prompt to: ${url}`);
        try {
            const response = await axios.post(url, {
                prompt: prompt,
                client_id: this.clientId
            });
            return response.data;
        } catch (error: any) {
            console.error(`Error queueing prompt: ${error.message}`);
            if (error.response) {
                console.error('Response data:', JSON.stringify(error.response.data, null, 2));
            }
            throw error;
        }
    }

    async waitForExecution(promptId: string): Promise<void> {
        return new Promise((resolve, reject) => {
            if (!this.ws) {
                reject(new Error('WebSocket not initialized'));
                return;
            }

            const messageHandler = (data: WebSocket.Data) => {
                try {
                    if (typeof data !== 'string' && !Buffer.isBuffer(data)) return;
                    const messageStr = data.toString();
                    if (!messageStr.startsWith('{')) return;

                    const message = JSON.parse(messageStr);

                    if (message.type === 'execution_success') {
                        if (message.data.prompt_id === promptId) {
                            console.log('Execution success!');
                            this.ws?.off('message', messageHandler);
                            resolve();
                        }
                    } else if (message.data.prompt_id === promptId) {
                        if (message.type === 'executing') {
                            console.log(`Executing node: ${message.data.node}`);
                        } else if (message.type === 'execution_cached') {
                            console.log(`Cached nodes: ${message.data.nodes.length}`);
                        }
                    }
                } catch (e) {
                    // Ignore
                }
            };

            this.ws.on('message', messageHandler);

            // Timeout after 5 minutes
            setTimeout(() => {
                this.ws?.off('message', messageHandler);
                reject(new Error('Timeout waiting for execution'));
            }, 300000);
        });
    }

    async getHistory(promptId: string): Promise<any> {
        const url = `http://${this.serverAddress}/history/${promptId}`;
        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error: any) {
            console.error(`Error fetching history: ${error.message}`);
            throw error;
        }
    }

    async getImage(filename: string, subfolder: string, type: string): Promise<Buffer> {
        const url = `http://${this.serverAddress}/view`;
        try {
            const response = await axios.get(url, {
                params: {
                    filename,
                    subfolder,
                    type
                },
                responseType: 'arraybuffer'
            });
            return response.data;
        } catch (error: any) {
            console.error(`Error downloading image: ${error.message}`);
            throw error;
        }
    }

    async close() {
        if (this.ws) {
            this.ws.close();
        }
    }
}

async function main() {
    if (!fs.existsSync(WORKFLOW_PATH)) {
        console.error(`Workflow file not found at: ${WORKFLOW_PATH}`);
        process.exit(1);
    }

    const client = new ComfyUIClient(SERVER_ADDRESS, CLIENT_ID);

    try {
        console.log('--- Qwen Image ComfyUI Test Script ---');
        await client.connect();

        // 1. Load Workflow
        const workflowRaw = fs.readFileSync(WORKFLOW_PATH, 'utf-8');
        const workflow = JSON.parse(workflowRaw);

        // 2. Patch Inputs
        // Node 91: Prompt Text (PrimitiveStringMultiline)
        if (workflow["91"] && workflow["91"].inputs) {
            console.log("Patching Prompt (Node 91)...");
            // Appending a random tag to ensure unique generation if cached
            const currentPrompt = workflow["91"].inputs.value;
            workflow["91"].inputs.value = currentPrompt + `\n\n(Test Run ${new Date().toISOString()})`;
        }

        // Node 86:3: KSampler (Seed)
        if (workflow["86:3"] && workflow["86:3"].inputs) {
            console.log("Patching Seed (Node 86:3)...");
            workflow["86:3"].inputs.seed = Math.floor(Math.random() * 1000000000000);
        }

        // 3. Queue Prompt
        const promptResponse = await client.queuePrompt(workflow);
        const promptId = promptResponse.prompt_id;
        console.log(`Prompt ID: ${promptId}`);

        // 4. Wait for Execution
        await client.waitForExecution(promptId);

        // 5. Download Result
        console.log('Downloading results...');
        const history = await client.getHistory(promptId);

        if (history[promptId] && history[promptId].outputs) {
            for (const nodeId in history[promptId].outputs) {
                const output = history[promptId].outputs[nodeId];
                if (output.images) {
                    for (const img of output.images) {
                        console.log(`Found output image: ${img.filename}`);
                        const buf = await client.getImage(img.filename, img.subfolder, img.type);
                        const outPath = path.join(OUTPUT_DIR, `qwen-${promptId}-${img.filename}`);
                        fs.writeFileSync(outPath, buf);
                        console.log(`Saved to ${outPath}`);
                    }
                }
            }
        }

    } catch (error: any) {
        console.error('Script failed:', error.message);
        process.exit(1);
    } finally {
        await client.close();
    }
}

main();
