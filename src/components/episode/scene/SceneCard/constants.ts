export const CAMERA_OPTIONS = [
    { value: "closeup", label: "特写 (Close-up)" },
    { value: "medium", label: "中景 (Medium Shot)" },
    { value: "wide", label: "远景 (Wide Shot)" },
    { value: "pov", label: "第一人称 (POV)" },
    { value: "over-shoulder", label: "过肩 (Over-Shoulder)" },
];

export const getCameraLabel = (cameraType?: string | null) => {
    const option = CAMERA_OPTIONS.find(opt => opt.value === cameraType);
    return option?.label || cameraType || "未设置";
};
