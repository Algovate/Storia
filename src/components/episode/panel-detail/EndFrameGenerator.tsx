import { Wand2, Loader2 } from "lucide-react";
import { supportsEndFrame } from "@/lib/video/modelCapabilities";

interface EndFrameGeneratorProps {
    onGenerate: () => void;
    isGenerating: boolean;
    videoModel: string | null;
}

/**
 * Smart generate button for end frame with model capability check
 */
export function EndFrameGenerator({
    onGenerate,
    isGenerating,
    videoModel,
}: EndFrameGeneratorProps) {
    const modelSupportsEndFrame = supportsEndFrame(videoModel);

    if (!modelSupportsEndFrame) {
        return null;
    }

    return (
        <button
            onClick={onGenerate}
            disabled={isGenerating}
            className="relative aspect-video rounded-md border-2 border-dashed border-primary/30 hover:border-primary/50 hover:bg-primary/5 transition-colors flex flex-col items-center justify-center gap-2 text-primary disabled:opacity-50 disabled:cursor-not-allowed"
        >
            {isGenerating ? (
                <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
                <Wand2 className="h-5 w-5" />
            )}
            <span className="text-[11px] font-medium">
                {isGenerating ? "生成中..." : "智能生成"}
            </span>
        </button>
    );
}
