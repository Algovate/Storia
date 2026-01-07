import { Target } from "lucide-react";

interface EndFrameRecommendationProps {
    show: boolean;
    duration?: number;
    isExtension?: boolean;
}

export function EndFrameRecommendation({
    show,
    duration,
    isExtension,
}: EndFrameRecommendationProps) {
    if (!show) return null;

    const reason = isExtension
        ? "延续分镜链"
        : duration && duration >= 30
            ? "长镜头"
            : "AI推荐";

    return (
        <div className="flex items-center gap-2 mt-2 px-2 py-1.5 bg-purple-500/10 rounded-md border border-purple-500/20">
            <Target className="h-3.5 w-3.5 text-purple-500" />
            <span className="text-xs text-purple-600 dark:text-purple-400 font-medium">
                🎯 建议使用结束帧
            </span>
            <span className="text-[10px] text-purple-500/70">({reason})</span>
        </div>
    );
}
