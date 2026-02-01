import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import axios from 'axios';
import FormData from 'form-data';

const SERVER_ADDRESS = '107.222.215.224:45083';
const CLIENT_ID = 'd73f63e4-7797-4dd1-8b62-10a2fe824067';
const WORKFLOW_PATH = path.join(__dirname, 'fixtures/wan_workflow.json');
// Adjust these to point to your actual test assets
const TEST_IMAGE_PATH = path.join(__dirname, 'fixtures/wan-2.2-end_image.jpg');
const TEST_VIDEO_PATH = path.join(__dirname, 'fixtures/test_video.mp4');

const UPLOAD_IMAGE_NAME = 'wan_test_image.jpg';
const UPLOAD_VIDEO_NAME = 'wan_test_video.mp4';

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

    async uploadFile(filePath: string, filename: string, type: 'input' | 'output' | 'temp' = 'input'): Promise<any> {
        const url = `http://${this.serverAddress}/upload/image`;
        console.log(`Uploading file ${filename} to ${url}...`);

        const form = new FormData();
        form.append('image', fs.createReadStream(filePath), filename);
        form.append('type', type);
        form.append('overwrite', 'true');

        try {
            const response = await axios.post(url, form, {
                headers: form.getHeaders(),
            });
            console.log(`Upload success: ${filename}`);
            return response.data;
        } catch (error: any) {
            console.error(`Upload failed: ${error.message}`);
            if (error.response) {
                console.error('Upload Response data:', JSON.stringify(error.response.data, null, 2));
            }
            throw error;
        }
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

    async getObjectInfo(nodeClass?: string): Promise<any> {
        const url = `http://${this.serverAddress}/object_info` + (nodeClass ? `/${nodeClass}` : '');
        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error: any) {
            console.error(`Error fetching object info: ${error.message}`);
            throw error;
        }
    }

    async flattenSubgraphs(uiJson: any): Promise<any> {
        const subgraphs = uiJson.definitions?.subgraphs || [];
        const subgraphMap = new Map<string, any>();
        subgraphs.forEach((sg: any) => subgraphMap.set(sg.id, sg));

        let expanded = false;
        let iterations = 0;

        // Helper to generate unique ID
        const genId = () => Math.floor(Math.random() * 1000000000) + 100000;

        do {
            expanded = false;
            iterations++;
            if (iterations > 10) break; // Safety break

            const newNodes: any[] = [];

            // Build Link Map for current state (LinkID -> LinkObj)
            const linkMap = new Map<number, any>();
            if (Array.isArray(uiJson.links)) {
                uiJson.links.forEach((l: any) => linkMap.set(l[0], l));
            }

            for (const node of uiJson.nodes) {
                const def = subgraphMap.get(node.type);
                if (!def) {
                    newNodes.push(node);
                    continue;
                }

                // It's a subgraph node. Flatten it.
                expanded = true;
                console.log(`Flattening subgraph node ${node.id} (${node.type})...`);

                // 1. Clone Internal Nodes & Remap IDs (All Link IDs)
                const internalNodes = JSON.parse(JSON.stringify(def.nodes));
                const idMap = new Map<number, number>(); // OldNodeID -> NewNodeID
                const linkIdMap = new Map<number, number>(); // OldLinkID -> NewLinkID

                // Helper to get cached new link ID or create one
                const getNewLinkId = (oldId: number) => {
                    if (!linkIdMap.has(oldId)) {
                        linkIdMap.set(oldId, genId());
                    }
                    return linkIdMap.get(oldId)!;
                };

                // Remap Node IDs
                internalNodes.forEach((inode: any) => {
                    const newId = genId();
                    idMap.set(inode.id, newId);
                    inode.id = newId;
                });

                // Harvest and Remap ALL Link IDs from definition inputs/outputs too
                if (def.inputs) {
                    def.inputs.forEach((i: any) => i.linkIds?.forEach((lid: number) => getNewLinkId(lid)));
                }
                if (def.outputs) {
                    def.outputs.forEach((o: any) => o.linkIds?.forEach((lid: number) => getNewLinkId(lid)));
                }

                // Remap Links in Nodes
                internalNodes.forEach((inode: any) => {
                    // Outputs
                    if (inode.outputs) {
                        inode.outputs.forEach((out: any) => {
                            if (out.links) {
                                out.links = out.links.map((oldId: number) => getNewLinkId(oldId));
                            }
                        });
                    }
                    // Inputs
                    if (inode.inputs) {
                        inode.inputs.forEach((inp: any) => {
                            if (inp.link) {
                                inp.link = getNewLinkId(inp.link);
                            }
                        });
                    }
                });

                // 2. Resolve Bridge Inputs
                const availableWidgets = [...(node.widgets_values || [])];

                if (def.inputs) {
                    def.inputs.forEach((defIn: any) => {
                        // Start by checking if connected in Outer Graph
                        const instanceInput = node.inputs?.find((i: any) => i.name === defIn.name);
                        const outerLinkId = instanceInput?.link;

                        const targetInternalLinkIds = new Set((defIn.linkIds || []).map((lid: number) => getNewLinkId(lid)));

                        if (outerLinkId) {
                            const outerLink = linkMap.get(outerLinkId);
                            // Logic: replace internal usage of targetInternalLinkIds with new link from Outer Source
                            internalNodes.forEach((inode: any) => {
                                if (inode.inputs) {
                                    inode.inputs.forEach((inp: any) => {
                                        if (inp.link && targetInternalLinkIds.has(inp.link)) {
                                            const newLinkId = genId();
                                            const newLink = [
                                                newLinkId,
                                                outerLink[1], // Origin Node
                                                outerLink[2], // Origin Slot
                                                inode.id,     // Target Node (New Internal ID)
                                                0,            // Target Slot (will fix index below)
                                                outerLink[5]  // Type
                                            ];

                                            // Fix target slot index
                                            const inputIndex = inode.inputs.indexOf(inp);
                                            newLink[4] = inputIndex;

                                            uiJson.links.push(newLink);
                                            inp.link = newLinkId;
                                        }
                                    });
                                }
                            });
                        } else {
                            // Not connected -> Use Default Values based on Name
                            let defaultVal: any = undefined;
                            const name = defIn.name?.toLowerCase();

                            if (name === 'width') defaultVal = 832;
                            else if (name === 'height') defaultVal = 480;
                            else if (name === 'fps') defaultVal = 16;
                            else if (name === 'seed') defaultVal = Math.floor(Math.random() * 100000);
                            else if (name === 'steps') defaultVal = 20;
                            else if (name === 'cfg') defaultVal = 5.0;
                            else if (name === 'sampler_name') defaultVal = 'euler';
                            else if (name === 'scheduler') defaultVal = 'simple';
                            else if (name === 'denoise') defaultVal = 1.0;
                            else if (name === 'batch_index') defaultVal = 0;
                            else if (name === 'length') defaultVal = 16;

                            if (defaultVal !== undefined) {
                                internalNodes.forEach((inode: any) => {
                                    if (inode.inputs) {
                                        inode.inputs.forEach((inp: any) => {
                                            if (inp.link && targetInternalLinkIds.has(inp.link)) {
                                                delete inp.link;
                                                inp.value = defaultVal;
                                            }
                                        });
                                    }
                                });
                            }
                        }
                    });
                }

                // 3. Resolve Bridge Outputs
                if (def.outputs) {
                    for (let i = 0; i < def.outputs.length; i++) {
                        const defOut = def.outputs[i];
                        let internalSource: { nodeId: number, slot: number } | null = null;

                        const originalLinkIds = defOut.linkIds || [];
                        const remappedLinkIds = originalLinkIds.map((lid: number) => getNewLinkId(lid));

                        // Find internal node that outputs one of these remapped links
                        for (const checkId of remappedLinkIds) {
                            const originNodeNew = internalNodes.find((n: any) => n.outputs?.some((o: any) => o.links?.includes(checkId)));
                            if (originNodeNew) {
                                const outputIndex = originNodeNew.outputs.findIndex((o: any) => o.links?.includes(checkId));
                                internalSource = { nodeId: originNodeNew.id, slot: outputIndex };
                                break;
                            }
                        }

                        if (internalSource) {
                            // Redirect Outer Links leaving Instance Node Slot `i`
                            const outerLinks = uiJson.links.filter((l: any) => l[1] === node.id && l[2] === i);
                            outerLinks.forEach((l: any) => {
                                l[1] = internalSource!.nodeId;
                                l[2] = internalSource!.slot;
                            });
                        }
                    }
                }

                // 4. Register Internal Links (Crucial for convertUiToApi to find sources)
                internalNodes.forEach((inode: any) => {
                    if (inode.outputs) {
                        inode.outputs.forEach((out: any, slotIndex: number) => {
                            if (out.links) {
                                out.links.forEach((linkId: number) => {
                                    uiJson.links.push([
                                        linkId,
                                        inode.id,
                                        slotIndex,
                                        0,
                                        0,
                                        out.type || 'Msg'
                                    ]);
                                });
                            }
                        });
                    }
                });

                newNodes.push(...internalNodes);
            } // end for nodes

            uiJson.nodes = newNodes;

        } while (expanded);

        return uiJson;
    }

    async convertUiToApi(uiJson: any): Promise<any> {
        console.log("Flattening subgraphs...");
        const flattenedJson = await this.flattenSubgraphs(uiJson);

        console.log("Converting UI workflow to API format...");
        const apiWorkflow: any = {};
        const linkMap = new Map<number, [string, number]>(); // linkId -> [nodeId, slotIndex]

        // 1. Build Link Map
        if (Array.isArray(flattenedJson.links)) {
            flattenedJson.links.forEach((link: any) => {
                const [id, originNodeId, originSlot, targetNodeId, targetSlot, type] = link;
                linkMap.set(id, [originNodeId.toString(), originSlot]);
            });
        }

        // 2. Fetch Object Info
        const nodeTypes = new Set<string>();
        if (Array.isArray(flattenedJson.nodes)) {
            flattenedJson.nodes.forEach((node: any) => nodeTypes.add(node.type));
        }

        const objectInfoCache: any = {};
        try {
            // global info
            // const globalInfo = await this.getObjectInfo();
            // Object.assign(objectInfoCache, globalInfo);
        } catch (e) { }

        for (const type of nodeTypes) {
            if (!objectInfoCache[type]) {
                try {
                    objectInfoCache[type] = await this.getObjectInfo(type).then(res => res[type]);
                    console.log(`Fetching info for: ${type}`);
                    objectInfoCache[type] = await this.getObjectInfo(type).then(res => res[type]);
                } catch (e: any) {
                    console.warn(`Failed to fetch info for ${type}: ${e.message}`);
                }
            }
        }
        console.log("Finished fetching object info. Converting nodes...");

        // 3. Convert Nodes
        // First identify valid nodes to prevent linking to missing ones (causes KeyErrors)
        const validNodeIds = new Set<string>();
        if (Array.isArray(flattenedJson.nodes)) {
            flattenedJson.nodes.forEach((node: any) => {
                const info = objectInfoCache[node.type];
                if (info) {
                    validNodeIds.add(node.id.toString());
                } else if (['Reroute', 'Note', 'MarkdownNote', 'PrimitiveNode'].includes(node.type)) {
                    // logic for reroute? usually handled by link map, but if simple node:
                    validNodeIds.add(node.id.toString());
                }
            });
        }

        if (Array.isArray(flattenedJson.nodes)) {
            for (const node of flattenedJson.nodes) {
                const info = objectInfoCache[node.type];
                if (!info) {
                    if (!['Reroute', 'Note', 'MarkdownNote', 'PrimitiveNode'].includes(node.type)) {
                        console.warn(`Skipping node ${node.id} (${node.type}) - unknown type.`);
                    }
                    continue;
                }

                const inputs: any = {};

                if (node.inputs) {
                    node.inputs.forEach((input: any) => {
                        if (input.link && linkMap.has(input.link)) {
                            const [originId, originSlot] = linkMap.get(input.link!)!;
                            // Only connect if origin is valid
                            if (validNodeIds.has(originId)) {
                                inputs[input.name] = [originId, originSlot];
                            } else {
                                console.warn(`Node ${node.id} input ${input.name} points to missing node ${originId}. Ignoring.`);
                            }
                        } else if (input.value !== undefined) {
                            // Handle Value injection from flattenSubgraphs
                            inputs[input.name] = input.value;
                        }
                    });
                }

                if (node.widgets_values) {
                    const widgetValues = [...node.widgets_values];
                    const processArgs = (args: any) => {
                        for (const [name, config] of Object.entries(args || {})) {
                            const isSocket = node.inputs && node.inputs.find((i: any) => i.name === name);
                            const type = Array.isArray(config) ? config[0] : config;

                            // Heuristic: Primitives consume widgets
                            const isPrimitive = ['INT', 'FLOAT', 'STRING', 'BOOLEAN', 'COMBO'].includes(type);

                            if (isPrimitive && widgetValues.length > 0) {
                                const val = widgetValues.shift();
                                if (!isSocket) {
                                    inputs[name] = val;
                                }
                            } else if (!isPrimitive && !isSocket && widgetValues.length > 0) {
                                // Sometimes other types might consume widgets if manually set? 
                                // But usually MODEL/IMAGE don't.
                                // If we have leftover widgets and no more primitives, safe to assume?
                                // Let's stick to strict primitive check for now.
                            }
                        }
                    };
                    processArgs(info.input?.required);
                    processArgs(info.input?.optional);
                }

                apiWorkflow[node.id] = {
                    inputs: inputs,
                    class_type: node.type,
                    _meta: { title: node.title }
                };
            }
        }

        return apiWorkflow;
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
        });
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
    // We create dummy assets if missing or just use variables
    // But for this test we assume they exist or we don't care about upload if they are optional
    // Actually the script logic converts video if needed

    const client = new ComfyUIClient(SERVER_ADDRESS, CLIENT_ID);

    try {
        console.log('--- Wan2.1 ComfyUI Test Script ---');
        await client.connect();

        // Convert Video Image if needed
        let videoToUploadPath = TEST_VIDEO_PATH;
        if (TEST_VIDEO_PATH.endsWith('.jpg') || TEST_VIDEO_PATH.endsWith('.png')) {
            console.log('Detected image for video input. Converting to MP4...');
            const tempVideoPath = path.join(__dirname, 'fixtures/temp_converted_video.mp4');
            try {
                const { execSync } = await import('child_process');
                execSync(`ffmpeg -y -loop 1 -i "${TEST_VIDEO_PATH}" -c:v libx264 -t 2 -pix_fmt yuv420p "${tempVideoPath}"`, { stdio: 'inherit' });
                videoToUploadPath = tempVideoPath;
            } catch (e) {
                console.error('FFmpeg conversion failed:', e);
                // Continue if ffmpeg fails? No
            }
        }

        // 1. Upload Assets
        // Skipping upload to avoid 500 error, assuming files exist from previous run
        console.log('Skipping upload, assuming files exist on server...');
        // await client.uploadFile(TEST_IMAGE_PATH, UPLOAD_IMAGE_NAME, 'input');
        // await client.uploadFile(videoToUploadPath, UPLOAD_VIDEO_NAME, 'input');

        // 2. Load and Patch Workflow
        const workflowRaw = fs.readFileSync(WORKFLOW_PATH, 'utf-8');
        const workflow = JSON.parse(workflowRaw);

        let apiWorkflow: any = {};
        if (Array.isArray(workflow.nodes)) {
            console.log("Detected UI workflow format. Converting to API format...");
            apiWorkflow = await client.convertUiToApi(workflow);
        } else {
            apiWorkflow = workflow;
        }

        // Patch Inputs
        if (apiWorkflow["145"]) {
            console.log("Patching LoadVideo (145)...");
            const inputs = apiWorkflow["145"].inputs;
            if (inputs.video !== undefined) inputs.video = UPLOAD_VIDEO_NAME;
            if (inputs.file !== undefined) inputs.file = UPLOAD_VIDEO_NAME;
            if (inputs.video === undefined && inputs.file === undefined) {
                inputs.file = UPLOAD_VIDEO_NAME;
            }
        }

        if (apiWorkflow["10"]) {
            console.log("Patching LoadImage (10)...");
            apiWorkflow["10"].inputs.image = UPLOAD_IMAGE_NAME;
        }

        fs.writeFileSync(path.join(__dirname, '../output/debug_workflow_api.json'), JSON.stringify(apiWorkflow, null, 2));

        // 3. Queue Prompt
        const promptResponse = await client.queuePrompt(apiWorkflow);
        const promptId = promptResponse.prompt_id;
        console.log(`Prompt ID: ${promptId}`);

        // 4. Wait
        await client.waitForExecution(promptId);

        // 5. Download Result
        // (Simplified for now, just checking success)

    } catch (error: any) {
        console.error('Script failed:', error.message);
        process.exit(1);
    } finally {
        await client.close();
    }
}

main();
