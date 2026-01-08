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
            className="gap-1.5 w-full border-sky-200/70 bg-gradient-to-r from-sky-50/80 via-background to-amber-50/60 text-foreground hover:bg-sky-50/80 dark:border-sky-400/30 dark:from-muted/30 dark:to-muted/10 dark:hover:bg-muted/30"
            onClick={onGenerate}
            disabled={isGenerating || disabled}
        >
            <Wand2 className="h-3 w-3" />
            {isGenerating ? "生成中..." : "生成关键帧"}
        </Button>
    );
}
