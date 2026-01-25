import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { Scan, RefreshCw, Video, Trash2, Scissors } from "lucide-react";

interface PanelQuickActionsProps {
    onPreview?: () => void;
    onRegenerateImage?: () => void;
    onGenerateVideo?: () => void;
    onDelete?: () => void;
    onSplit?: () => void;
    isGenerating?: boolean;
    className?: string; // Allow custom positioning/styling
}

export function PanelQuickActions({
    onPreview,
    onRegenerateImage,
    onGenerateVideo,
    onDelete,
    onSplit,
    isGenerating,
    className
}: PanelQuickActionsProps) {
    if (!onPreview && !onRegenerateImage && !onGenerateVideo && !onDelete && !onSplit) {
        return null;
    }

    return (
        <div className={cn(
            "flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 backdrop-blur-sm p-1 rounded-md shadow-sm border border-border/50",
            className
        )}>
            {onPreview && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm hover:bg-background hover:text-foreground text-muted-foreground"
                    onClick={(e) => { e.stopPropagation(); onPreview(); }}
                    title="预览模式"
                >
                    <Scan className="h-4 w-4" />
                </Button>
            )}
            {onRegenerateImage && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm hover:bg-background hover:text-foreground text-muted-foreground"
                    onClick={(e) => { e.stopPropagation(); onRegenerateImage(); }}
                    disabled={isGenerating}
                    title="重新生成图片"
                >
                    <RefreshCw className={cn("h-4 w-4", isGenerating && "animate-spin")} />
                </Button>
            )}
            {onGenerateVideo && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm hover:bg-background hover:text-foreground text-muted-foreground"
                    onClick={(e) => { e.stopPropagation(); onGenerateVideo(); }}
                    disabled={isGenerating}
                    title="生成视频"
                >
                    <Video className="h-4 w-4" />
                </Button>
            )}
            {onSplit && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm hover:bg-background hover:text-foreground text-muted-foreground"
                    onClick={(e) => { e.stopPropagation(); onSplit(); }}
                    title="拆分分镜"
                >
                    <Scissors className="h-4 w-4" />
                </Button>
            )}
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-sm hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 text-muted-foreground"
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    title="删除"
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            )}
        </div>
    );
}
