import { Button } from "@/components/ui";
import { Wand2 } from "lucide-react";
import { supportsEndFrame } from "@/lib/video/modelCapabilities";

interface KeyframeGeneratorProps {
    onGenerate: () => void;
    isGenerating: boolean;
    videoModel?: string | null;
    disabled?: boolean;
}

export function KeyframeGenerator({
    onGenerate,
    isGenerating,
    videoModel,
    disabled
}: KeyframeGeneratorProps) {
    const canGenerate = !!videoModel && supportsEndFrame(videoModel);

    if (!canGenerate) return null;

    return (
        <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1 w-full"
            onClick={onGenerate}
            disabled={isGenerating || disabled}
        >
            <Wand2 className="h-3 w-3" />
            {isGenerating ? "生成中..." : "生成关键帧"}
        </Button>
    );
}
