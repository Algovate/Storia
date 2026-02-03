import { WorkflowDefinition } from "./types";

export const COMFY_WORKFLOWS: WorkflowDefinition[] = [
    {
        modelIds: ["qwen-image-2512"],
        type: "image",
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
    },
    {
        modelIds: ["wan-video-14b"],
        type: "video",
        path: 'config/workflows/comfyui/video_wan2_2_14B_fun_inpaint.json',
        mapping: {
            promptNodeId: "99",
            seedNodeIds: ["95", "96"],
            resolutionNodeId: "111",
            frameCountNodeId: "111", // WanFunInpaintToVideo has 'length'
            frameCountInputKey: "length",
            inputImageNodeId: "110",
            endImageNodeId: "112"
        }
    },
    {
        modelIds: ["wan2.1-i2v"],
        type: "video",
        path: 'config/workflows/comfyui/video_wan2_2_14B_i2v.json',
        mapping: {
            promptNodeId: "93",
            negativePromptNodeId: "89",
            seedNodeIds: ["85", "86"],
            resolutionNodeId: "98",
            frameCountNodeId: "98",
            frameCountInputKey: "length",
            inputImageNodeId: "97"
        }
    },
    {
        modelIds: ["wan-vace-14b"],
        type: "video",
        path: 'config/workflows/comfyui/video_wan_vace_14B_ref2v.json',
        mapping: {
            promptNodeId: "105",
            seedNodeIds: ["108"],
            resolutionNodeId: "109",
            inputImageNodeId: "73"
        }
    },
    {
        modelIds: ["netayume-lumina-3.5"],
        type: "image",
        path: 'config/workflows/comfyui/image_netayume_lumina_t2i.json',
        mapping: {
            promptNodeId: "26:24",
            promptInputKey: "value",
            negativePromptNodeId: "25:24",
            negativePromptInputKey: "value",
            seedNodeIds: ["3"],
            seedInputKey: "seed",
            resolutionNodeId: "13",
            defaultSquareSize: 1024
        }
    },
    {
        modelIds: ["omnigen-2"],
        type: "image",
        path: 'config/workflows/comfyui/image_omnigen2_t2i.json',
        mapping: {
            promptNodeId: "42:6",
            promptInputKey: "text",
            negativePromptNodeId: "42:7",
            negativePromptInputKey: "text",
            seedNodeIds: ["42:21"],
            seedInputKey: "noise_seed",
            resolutionNodeId: "42:11",
            defaultSquareSize: 1024
        }
    },
    {
        modelIds: ["qwen-image-controlnet"],
        type: "image",
        path: 'config/workflows/comfyui/image_qwen_image_controlnet_patch.json',
        mapping: {
            promptNodeId: "6",
            negativePromptNodeId: "7",
            seedNodeIds: ["3"],
            seedInputKey: "seed",
            inputImageNodeId: "71",
            controlNetStrengthNodeId: "69"
        }
    }
];
