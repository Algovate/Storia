import { Button } from "@/components/ui";
import { Loader2, LayoutGrid, Wand2, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface PanelEmptyStateProps {
    isGenerating: boolean;
    regeneratingPanelId: string | null;
    panelId: string;
    onRegenerateImage?: () => void;
    isRegeneratingImage?: boolean;
    onDryRun: (type: 'image') => void;
    scriptRows: { label: string; value: string | null | undefined }[];
    isSummaryVisible: boolean;
    onToggleSummary: () => void;
}

export function PanelEmptyState({
    isGenerating,
    regeneratingPanelId,
    panelId,
    onRegenerateImage,
    isRegeneratingImage,
    onDryRun,
    scriptRows,
    isSummaryVisible,
    onToggleSummary
}: PanelEmptyStateProps) {
    const isThisPanelRegenerating = regeneratingPanelId === panelId;

    return (
        <div className="flex flex-col items-center gap-3">
            <div className="h-[240px] aspect-[3/4] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 bg-muted/20">
                {isThisPanelRegenerating || isGenerating ? (
                    <>
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        <p className="text-xs text-muted-foreground animate-pulse">正在生成首帧...</p>
                    </>
                ) : (
                    <>
                        <div className="flex flex-col items-center gap-1.5">
                            <LayoutGrid className="h-8 w-8 text-muted-foreground/30" />
                            <p className="text-xs text-muted-foreground">待生成</p>
                        </div>
                        {onRegenerateImage && (
                            <Button
                                size="sm"
                                onClick={onRegenerateImage}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    onDryRun('image');
                                }}
                                disabled={isRegeneratingImage || isGenerating}
                                className="gap-1.5 mt-1.5 text-xs h-7"
                                title="生成首帧 (右键预览)"
                            >
                                <Wand2 className="h-3 w-3" />
                                生成首帧
                            </Button>
                        )}
                    </>
                )}
            </div>
            <div className="w-[min(480px,90vw)] rounded-xl border border-border/60 bg-background/80 dark:bg-background/90 backdrop-blur px-3 py-2 shadow-sm">
                <div className="flex items-center justify-between mb-1.5">
                    <div className="text-[11px] text-muted-foreground dark:text-muted-foreground/90">剧本预览</div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 px-1.5 text-[10px]"
                            onClick={onToggleSummary}
                        >
                            {isSummaryVisible ? (
                                <>
                                    <EyeOff className="h-2.5 w-2.5 mr-0.5" />
                                    隐藏
                                </>
                            ) : (
                                <>
                                    <Eye className="h-2.5 w-2.5 mr-0.5" />
                                    显示
                                </>
                            )}
                        </Button>
                    </div>
                </div>
                {isSummaryVisible ? (
                    scriptRows.length > 0 ? (
                        <div className="space-y-1.5 text-xs">
                            {scriptRows.map((row) => (
                                <div key={row.label} className="flex items-start gap-1.5">
                                    <span className="text-[10px] text-muted-foreground dark:text-muted-foreground/90 shrink-0 w-7">{row.label}</span>
                                    <span className="leading-relaxed text-foreground/90 dark:text-foreground text-xs">{row.value}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-xs text-muted-foreground dark:text-muted-foreground/90">暂无剧本内容</div>
                    )
                ) : (
                    <div className="text-sm text-muted-foreground dark:text-muted-foreground/90">剧本摘要已隐藏</div>
                )}
            </div>
        </div>
    );
}
