export const PIXELS_PER_SECOND = 40;

export const SFX_INTENSITY_COLORS: Record<string, string> = {
    high: "bg-red-400",
    medium: "bg-yellow-400",
    low: "bg-green-400",
};

export const getSfxIntensityLabel = (intensity?: string) => {
    switch (intensity) {
        case "high":
            return "高";
        case "medium":
            return "中";
        case "low":
            return "低";
        default:
            return "未设";
    }
};
