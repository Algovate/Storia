import { Badge } from "@/components/ui";
import type { ContinuationChainContext } from "@/types/chain";
import { GitBranch, Clock, PlayCircle, ArrowUpFromLine } from "lucide-react";
import { formatTime } from "@/lib/config/timeline";

interface ChainIndicatorProps {
    chainContext: ContinuationChainContext;
}

export function ChainIndicator({ chainContext }: ChainIndicatorProps) {
    return (
        <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 text-sm font-medium">
                    <GitBranch className="h-4 w-4" />
                    <span>连续分镜链</span>
                    <Badge variant="secondary" className="h-5 px-1.5 bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700">
                        {chainContext.positionInChain + 1}/{chainContext.chainLength}
                    </Badge>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] bg-indigo-100/50 dark:bg-indigo-900/20 rounded p-2">
                <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                    <ArrowUpFromLine className="h-3 w-3 opacity-70" />
                    <span>首镜: #{chainContext.chainHeadIndex !== undefined ? chainContext.chainHeadIndex + 1 : "?"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                    <Clock className="h-3 w-3 opacity-70" />
                    <span>总长: {formatTime(chainContext.chainTotalDuration)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                    <PlayCircle className="h-3 w-3 opacity-70" />
                    <span>起始: +{formatTime(chainContext.startTimeInChain || 0)}</span>
                </div>
            </div>
        </div>
    );
}
