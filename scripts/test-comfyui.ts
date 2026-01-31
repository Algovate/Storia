import WebSocket from 'ws';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Default ComfyUI URL
const SERVER_ADDRESS = process.env.COMFYUI_HOST || '107.222.215.224:45083';
const CLIENT_ID = uuidv4();

interface ComfyUIHistory {
    [key: string]: {
        outputs: {
            [key: string]: {
                images: Array<{
                    filename: string;
                    subfolder: string;
                    type: string;
                }>;
            };
        };
    };
}

class ComfyUIClient {
    private ws: WebSocket | null = null;
    private serverAddress: string;
    private clientId: string;

    constructor(serverAddress: string, clientId: string) {
        this.serverAddress = serverAddress;
        this.clientId = clientId;
    }

    async connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            const wsUrl = `ws://${this.serverAddress}/ws?clientId=${this.clientId}`;
            console.log(`Connecting to WebSocket: ${wsUrl}`);

            this.ws = new WebSocket(wsUrl);

            this.ws.on('open', () => {
                console.log('WebSocket connected');
                resolve();
            });

            this.ws.on('error', (err) => {
                console.error('WebSocket error:', err);
                reject(err);
            });
        });
    }

    async queuePrompt(prompt: any): Promise<{ prompt_id: string; number: number; node_errors: any }> {
        const url = `http://${this.serverAddress}/prompt`;
        console.log(`Queueing prompt to: ${url}`);

        try {
            const response = await axios.post(url, {
                prompt: prompt,
                client_id: this.clientId,
            });
            return response.data;
        } catch (error: any) {
            console.error('Error queueing prompt:', error.message);
            if (error.response) {
                console.error('Response data:', error.response.data);
            }
            throw error;
        }
    }

    async getHistory(promptId: string): Promise<ComfyUIHistory> {
        const url = `http://${this.serverAddress}/history/${promptId}`;
        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error: any) {
            console.error('Error getting history:', error.message);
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
                    type,
                },
                responseType: 'arraybuffer',
            });
            return response.data;
        } catch (error: any) {
            console.error('Error getting image:', error.message);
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
                    // ws data can be Buffer or string. For ComfyUI, text messages are usually string.
                    // If it's binary, it's usually preview images (we ignore those here)
                    if (typeof data !== 'string' && !Buffer.isBuffer(data)) return;

                    const messageStr = data.toString();
                    // Heuristic to check if it's JSON
                    if (!messageStr.startsWith('{')) return;

                    const message = JSON.parse(messageStr);

                    if (message.type === 'execution_success') {
                        if (message.data.prompt_id === promptId) {
                            console.log('Execution success!');
                            this.ws?.off('message', messageHandler);
                            resolve();
                        }
                    } else if (message.type === 'executing') {
                        if (message.data.node === null && message.data.prompt_id === promptId) {
                            // Sent when execution is done? or just stopped?
                            // execution_success is more reliable for final output availability
                        } else if (message.data.prompt_id === promptId) {
                            console.log(`Executing node: ${message.data.node}`);
                        }
                    }
                } catch (e) {
                    // Ignore parse errors (might be binary data)
                }
            };

            this.ws.on('message', messageHandler);
        });
    }

    async getObjectInfo(nodeClass: string): Promise<any> {
        const url = `http://${this.serverAddress}/object_info/${nodeClass}`;
        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error: any) {
            console.error('Error getting object info:', error.message);
            throw error;
        }
    }

    async close() {
        if (this.ws) {
            this.ws.close();
        }
    }
}

// Basic Text-to-Image Workflow
// Uses default model checkpoint loading - user might need to change the model name
const workflow: any = {
    "3": {
        "inputs": {
            "seed": Math.floor(Math.random() * 100000000000000),
            "steps": 20,
            "cfg": 8,
            "sampler_name": "euler",
            "scheduler": "normal",
            "denoise": 1,
            "model": ["4", 0],
            "positive": ["6", 0],
            "negative": ["7", 0],
            "latent_image": ["5", 0]
        },
        "class_type": "KSampler",
        "_meta": {
            "title": "KSampler"
        }
    },
    "4": {
        "inputs": {
            // Trying a common model name, but this might fail if not present.
            // Often 'v1-5-pruned-emaonly.ckpt' is default in fresh installs.
            "ckpt_name": "v1-5-pruned-emaonly.ckpt"
        },
        "class_type": "CheckpointLoaderSimple",
        "_meta": {
            "title": "Load Checkpoint"
        }
    },
    "5": {
        "inputs": {
            "width": 512,
            "height": 512,
            "batch_size": 1
        },
        "class_type": "EmptyLatentImage",
        "_meta": {
            "title": "Empty Latent Image"
        }
    },
    "6": {
        "inputs": {
            "text": "beautiful scenery nature glass bottle landscape, purple galaxy bottle",
            "clip": ["4", 1]
        },
        "class_type": "CLIPTextEncode",
        "_meta": {
            "title": "CLIP Text Encode (Prompt)"
        }
    },
    "7": {
        "inputs": {
            "text": "text, watermark",
            "clip": ["4", 1]
        },
        "class_type": "CLIPTextEncode",
        "_meta": {
            "title": "CLIP Text Encode (Negative Prompt)"
        }
    },
    "8": {
        "inputs": {
            "samples": ["3", 0],
            "vae": ["4", 2]
        },
        "class_type": "VAEDecode",
        "_meta": {
            "title": "VAE Decode"
        }
    },
    "9": {
        "inputs": {
            "filename_prefix": "ComfyUI",
            "images": ["8", 0]
        },
        "class_type": "SaveImage",
        "_meta": {
            "title": "Save Image"
        }
    }
};

async function main() {
    const client = new ComfyUIClient(SERVER_ADDRESS, CLIENT_ID);

    try {
        console.log('--- ComfyUI Test Script ---');
        await client.connect();

        // 0. Get available checkpoints
        console.log('Fetching available checkpoints...');
        const checkpointInfo = await client.getObjectInfo('CheckpointLoaderSimple');
        let checkpointName = "v1-5-pruned-emaonly.ckpt"; // Fallback

        if (checkpointInfo && checkpointInfo.CheckpointLoaderSimple && checkpointInfo.CheckpointLoaderSimple.input && checkpointInfo.CheckpointLoaderSimple.input.required && checkpointInfo.CheckpointLoaderSimple.input.required.ckpt_name) {
            const availableCheckpoints = checkpointInfo.CheckpointLoaderSimple.input.required.ckpt_name[0];
            if (Array.isArray(availableCheckpoints) && availableCheckpoints.length > 0) {
                checkpointName = availableCheckpoints[0];
                console.log(`Using checkpoint: ${checkpointName}`);
            } else {
                console.warn('No checkpoints found in object info, using fallback.');
            }
        } else {
            console.warn('Could not parse checkpoint info, using fallback.');
        }

        // Update workflow with valid checkpoint
        workflow["4"].inputs.ckpt_name = checkpointName;

        // 1. Queue Prompt
        console.log('Queueing workflow...');
        // You can modify the prompt text here if needed
        // workflow["6"].inputs.text = "A futuristic city with flying cars"; 

        const promptResponse = await client.queuePrompt(workflow);
        const promptId = promptResponse.prompt_id;
        console.log(`Prompt ID: ${promptId}`);

        // 2. Wait for completion
        console.log('Waiting for execution...');
        await client.waitForExecution(promptId);

        // 3. Get History to find output images
        console.log('Getting history...');
        const history = await client.getHistory(promptId);

        if (history[promptId] && history[promptId].outputs) {
            // Find the '9' node outputs (SaveImage)
            // Or find any node that has 'images'.
            // In our workflow, node 9 is SaveImage.
            const outputNodeId = "9";
            const nodeOutput = history[promptId].outputs[outputNodeId];

            if (nodeOutput && nodeOutput.images && nodeOutput.images.length > 0) {
                const imageInfo = nodeOutput.images[0];
                console.log('Found output image:', imageInfo);

                // 4. Download Image
                console.log('Downloading image...');
                const imageBuffer = await client.getImage(
                    imageInfo.filename,
                    imageInfo.subfolder,
                    imageInfo.type
                );

                // Save to disk
                const outputDir = path.resolve(__dirname, '../output');
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }

                const outputPath = path.join(outputDir, `comfy-test-${promptId}.png`);
                fs.writeFileSync(outputPath, imageBuffer);
                console.log(`Image saved to: ${outputPath}`);
            } else {
                console.log('No images found in the output of node 9.');
                console.log('Full outputs:', JSON.stringify(history[promptId].outputs, null, 2));
            }
        } else {
            console.error('History not found or incomplete for prompt ID');
        }

    } catch (error) {
        if (error instanceof Error) {
            console.error('Script failed:', error.message);
        } else {
            console.error('Script failed with unknown error');
        }
        process.exit(1);
    } finally {
        await client.close();
    }
}

main();
