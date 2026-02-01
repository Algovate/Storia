
import { ConfigurableComfyVideoWorkflow, WorkflowNodeMapping } from "./configurableVideo";

export class WanVideoWorkflow extends ConfigurableComfyVideoWorkflow {
    workflowPath = 'config/workflows/comfyui/video_wan2_2_14B_fun_inpaint.json';

    mapping: WorkflowNodeMapping = {
        promptNodeId: "99",
        seedNodeIds: ["95", "96"],
        resolutionNodeId: "111",
        startImageNodeId: "110",
        endImageNodeId: "112"
    };
}
