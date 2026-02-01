
import { ConfigurableComfyVideoWorkflow, WorkflowNodeMapping } from "./configurableVideo";

export class WanVaceRef2VWorkflow extends ConfigurableComfyVideoWorkflow {
    workflowPath = 'config/workflows/comfyui/video_wan_vace_14B_ref2v.json';

    mapping: WorkflowNodeMapping = {
        promptNodeId: "105",
        seedNodeIds: ["108"],
        resolutionNodeId: "109",
        startImageNodeId: "73"
    };
}
