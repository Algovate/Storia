
import { ConfigurableComfyImageWorkflow, ImageWorkflowNodeMapping } from "./configurableImage";

export class QwenImageWorkflow extends ConfigurableComfyImageWorkflow {
    workflowPath = 'config/workflows/comfyui/qwen-image-2512.json';

    mapping: ImageWorkflowNodeMapping = {
        promptNodeId: "91",
        promptInputKey: "value",
        seedNodeId: "86:3",
        seedInputKey: "seed",
        resolutionNodeId: "86:58",
        defaultSquareSize: 1024,
        staticOverrides: {
            "86:37": {
                "unet_name": "qwen_image_edit_2509_fp8_e4m3fn.safetensors"
            }
        }
    };
}
