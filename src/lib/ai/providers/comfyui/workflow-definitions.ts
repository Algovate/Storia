
import { UniversalWorkflowNodeMapping } from "./workflows/configurable";

export const qwenImageConfig: { path: string; mapping: UniversalWorkflowNodeMapping } = {
    path: 'config/workflows/comfyui/qwen-image-2512.json',
    mapping: {
        promptNodeId: "91",
        promptInputKey: "value",
        seedNodeIds: ["86:3"],
        seedInputKey: "seed",
        resolutionNodeId: "86:58",
        defaultSquareSize: 1024,
        staticOverrides: {
            "86:37": {
                "unet_name": "qwen_image_edit_2509_fp8_e4m3fn.safetensors"
            }
        }
    }
};

export const wanVideoConfig: { path: string; mapping: UniversalWorkflowNodeMapping } = {
    path: 'config/workflows/comfyui/video_wan2_2_14B_fun_inpaint.json',
    mapping: {
        promptNodeId: "99",
        seedNodeIds: ["95", "96"],
        resolutionNodeId: "111",
        inputImageNodeId: "110", // Renamed from startImageNodeId
        endImageNodeId: "112"
    }
};

export const wanVaceConfig: { path: string; mapping: UniversalWorkflowNodeMapping } = {
    path: 'config/workflows/comfyui/video_wan_vace_14B_ref2v.json',
    mapping: {
        promptNodeId: "105",
        seedNodeIds: ["108"],
        resolutionNodeId: "109",
        inputImageNodeId: "73" // Renamed from startImageNodeId
    }
};
