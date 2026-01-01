import { Badge } from "@/components/ui";
import { BarChart3, RefreshCw, Target } from "lucide-react";

interface ConfigSummaryBarProps {
    totalCount: number;
    changedCount: number;
    endFrameRecommendedCount: number;
}

export function ConfigSummaryBar({
    totalCount,
    changedCount,
    endFrameRecommendedCount,
}: ConfigSummaryBarProps) {
    return (
        <div className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{totalCount} 个分镜</span>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
                <Badge variant="default" className="bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/30">
                    <RefreshCw className="h-3 w-3 mr-1" />
                    {changedCount} 有变更
                </Badge>
            </div>
            {endFrameRecommendedCount > 0 && (
                <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                        <Badge variant="default" className="bg-purple-500/20 text-purple-600 dark:text-purple-400 border-purple-500/30">
                            <Target className="h-3 w-3 mr-1" />
                            {endFrameRecommendedCount} 建议结束帧
                        </Badge>
                    </div>
                </>
            )}
        </div>
    );
}
