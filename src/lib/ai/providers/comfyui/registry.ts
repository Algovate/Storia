
import { ComfyUIWorkflow } from "./workflows/base";
import { QwenImageWorkflow } from "./workflows/qwen";
import { WanVideoWorkflow } from "./workflows/wan";
import { WanVaceRef2VWorkflow } from "./workflows/wanVace";

export class WorkflowRegistry {
    private static instance: WorkflowRegistry;
    private workflows: Map<string, new () => ComfyUIWorkflow<any, any>>;

    private constructor() {
        this.workflows = new Map();
        this.registerDefaultWorkflows();
    }

    static getInstance(): WorkflowRegistry {
        if (!WorkflowRegistry.instance) {
            WorkflowRegistry.instance = new WorkflowRegistry();
        }
        return WorkflowRegistry.instance;
    }

    private registerDefaultWorkflows() {
        // Image Models
        this.register("qwen-image-2512", QwenImageWorkflow);

        // Video Models
        this.register("wan-video-14b", WanVideoWorkflow);
        this.register("wan2.1-i2v", WanVideoWorkflow); // Alias
        this.register("wan-vace-14b", WanVaceRef2VWorkflow);
    }

    register(modelId: string, workflowClass: new () => ComfyUIWorkflow<any, any>) {
        this.workflows.set(modelId, workflowClass);
    }

    getWorkflow(modelId: string): ComfyUIWorkflow<any, any> | undefined {
        const WorkflowClass = this.workflows.get(modelId);
        return WorkflowClass ? new WorkflowClass() : undefined;
    }
}
