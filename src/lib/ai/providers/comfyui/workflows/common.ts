
import { ComfyUIWorkflow, WorkflowContext } from "./base";

export interface CommonGenerationInput {
    aspectRatio?: string;
    size?: string;
    resolution?: string;
    [key: string]: any;
}

export abstract class ComfyBaseWorkflow<InputType extends CommonGenerationInput, OutputType> extends ComfyUIWorkflow<InputType, OutputType> {

    async loadWorkflowJson(): Promise<any> {
        const fs = await import('fs');
        const path = await import('path');

        const fullPath = path.join(process.cwd(), this.workflowPath);
        if (!fs.existsSync(fullPath)) {
            throw new Error(`Workflow file not found at ${fullPath}`);
        }

        const workflowRaw = fs.readFileSync(fullPath, 'utf-8');
        return JSON.parse(workflowRaw);
    }

    protected getResolution(input: InputType, defaultSquareSize: number = 720): { width: number, height: number } {
        let width = defaultSquareSize;
        let height = defaultSquareSize;

        if (input.aspectRatio === "16:9") {
            width = 1280;
            height = 720;
        } else if (input.aspectRatio === "9:16") {
            width = 720;
            height = 1280;
        } else if (input.aspectRatio === "1:1") {
            width = defaultSquareSize;
            height = defaultSquareSize;
        } else if (input.resolution === "1K") {
            width = 1024;
            height = 1024;
        }

        // Allow direct size override
        if (input.size) {
            const [w, h] = input.size.split("x").map(Number);
            if (!isNaN(w) && !isNaN(h)) {
                width = w;
                height = h;
            }
        }
        return { width, height };
    }

    protected async uploadImage(context: WorkflowContext, imageSrc: string, prefix: string = "upload"): Promise<string> {
        const filename = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`;
        const uploadRes = await context.client.uploadAsset(imageSrc, filename);
        return uploadRes.name || filename;
    }

    protected generateSeed(): number {
        return Math.floor(Math.random() * 1000000000000);
    }

    protected patchNodeInput(workflow: any, nodeId: string, key: string, value: any): void {
        if (workflow[nodeId] && workflow[nodeId].inputs) {
            workflow[nodeId].inputs[key] = value;
        }
    }
}
