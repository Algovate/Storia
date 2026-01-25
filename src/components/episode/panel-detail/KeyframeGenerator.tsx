import { Button } from "@/components/ui";
import { Wand2 } from "lucide-react";
import { supportsEndFrame } from "@/lib/video/modelCapabilities";

interface KeyframeGeneratorProps {
    onGenerate: () => void;
    isGenerating: boolean;
    videoModel?: string | null;
    disabled?: boolean;
    /** 尾帧（timeRatio >= 1）不支持生成，仅支持上传；主要用于与后续分镜链接 */
    isEndFrame?: boolean;
}

export function KeyframeGenerator({
    onGenerate,
    isGenerating,
    videoModel,
    disabled,
    isEndFrame = false,
}: KeyframeGeneratorProps) {
    const canGenerate = !!videoModel && supportsEndFrame(videoModel) && !isEndFrame;

    if (!canGenerate) return null;

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 w-7 p-0 border-sky-200/70 bg-gradient-to-r from-sky-50/80 via-background to-amber-50/60 hover:bg-sky-50/80 dark:border-sky-400/30 dark:from-muted/30 dark:to-muted/10 dark:hover:bg-muted/30"
            onClick={onGenerate}
            disabled={isGenerating || disabled}
            title={isGenerating ? "生成中..." : "生成关键帧"}
        >
            <Wand2 className="h-3.5 w-3.5" />
        </Button>
    );
}
