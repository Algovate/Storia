import { useMemo } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import { Scan, RefreshCw, Video, Trash2, PlusCircle, LucideIcon } from "lucide-react";

interface PanelQuickActionsProps {
    onPreview?: () => void;
    onRegenerateImage?: () => void;
    onDryRunImage?: () => void;
    onGenerateVideo?: () => void;
    onDryRunVideo?: () => void;
    onDelete?: () => void;
    onInsertAfter?: () => void;
    isInserting?: boolean;
    isRegeneratingImage?: boolean;
    isDeleting?: boolean;
    isGenerating?: boolean;
    className?: string; // Allow custom positioning/styling
}

interface QuickActionConfig {
    key: string;
    icon: LucideIcon;
    label: string;
    onClick?: () => void;
    onContextMenu?: () => void;
    isVisible?: boolean;
    isDisabled?: boolean;
    variant?: 'default' | 'destructive';
    iconClassName?: string;
}

export function PanelQuickActions({
    onPreview,
    onRegenerateImage,
    onDryRunImage,
    onGenerateVideo,
    onDryRunVideo,
    onDelete,
    onInsertAfter,
    isInserting,
    isRegeneratingImage,
    isDeleting,
    isGenerating,
    className
}: PanelQuickActionsProps) {
    if (!onPreview && !onRegenerateImage && !onGenerateVideo && !onDelete && !onInsertAfter) {
        return null;
    }

    const actions: QuickActionConfig[] = useMemo(() => [
        {
            key: 'preview',
            icon: Scan,
            label: "预览模式",
            onClick: onPreview,
            isVisible: !!onPreview,
        },
        {
            key: 'regenerate-image',
            icon: RefreshCw,
            label: "重新生成图片 (右键预览)",
            onClick: onRegenerateImage,
            onContextMenu: onDryRunImage,
            isVisible: !!onRegenerateImage,
            isDisabled: isRegeneratingImage || isGenerating,
            iconClassName: isRegeneratingImage ? "animate-spin" : undefined,
        },
        {
            key: 'generate-video',
            icon: Video,
            label: "生成视频 (右键预览)",
            onClick: onGenerateVideo,
            onContextMenu: onDryRunVideo,
            isVisible: !!onGenerateVideo,
            isDisabled: isGenerating,
        },
        {
            key: 'insert-after',
            icon: PlusCircle,
            label: "在后方插入 (AI生成)",
            onClick: onInsertAfter,
            isVisible: !!onInsertAfter,
            isDisabled: isInserting,
            iconClassName: isInserting ? "animate-spin" : undefined,
        },
        {
            key: 'delete',
            icon: Trash2,
            label: "删除",
            onClick: onDelete,
            isVisible: !!onDelete,
            isDisabled: isDeleting,
            iconClassName: isDeleting ? "animate-spin" : undefined,
            variant: 'destructive',
        }
    ], [
        onPreview,
        onRegenerateImage,
        onDryRunImage,
        onGenerateVideo,
        onDryRunVideo,
        onDelete,
        onInsertAfter,
        isInserting,
        isRegeneratingImage,
        isDeleting,
        isGenerating
    ]);

    return (
        <div className={cn(
            "flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 backdrop-blur-sm p-1 rounded-md shadow-sm border border-border/50",
            className
        )}>
            {actions.map((action) => {
                if (!action.isVisible || !action.onClick) return null;

                const isDestructive = action.variant === 'destructive';

                return (
                    <Button
                        key={action.key}
                        variant="ghost"
                        size="icon"
                        className={cn(
                            "h-7 w-7 rounded-sm hover:bg-background",
                            isDestructive
                                ? "hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 text-muted-foreground"
                                : "hover:text-foreground text-muted-foreground"
                        )}
                        onClick={(e) => {
                            e.stopPropagation();
                            action.onClick?.();
                        }}
                        onContextMenu={action.onContextMenu ? (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            action.onContextMenu?.();
                        } : undefined}
                        disabled={action.isDisabled}
                        title={action.label}
                    >
                        <action.icon className={cn("h-4 w-4", action.iconClassName)} />
                    </Button>
                );
            })}
        </div>
    );
}
