"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, AlertTriangle, CheckCircle, RefreshCcw, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button, useToast, ScrollArea } from "@/components/ui";
import { cn } from "@/lib/infra/utils";

interface ConsistencyIssue {
    id: string;
    type: "warning" | "error";
    category: "timeline" | "plot" | "pacing" | "completeness";
    title: string;
    description: string;
    entityId?: string;
}

interface ConsistencyPanelProps {
    seriesId: string;
}

const CATEGORY_LABELS = {
    timeline: "时间线",
    plot: "剧情线",
    pacing: "节奏与结构",
    completeness: "完整性",
};

export function ConsistencyPanel({ seriesId }: ConsistencyPanelProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [issues, setIssues] = useState<ConsistencyIssue[]>([]);

    const fetchIssues = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/consistency`);
            if (res.ok) {
                const data = await res.json();
                setIssues(data.issues || []);
            }
        } catch (error) {
            console.error("Failed to fetch consistency issues:", error);
            toast.error("检查失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId, toast]);

    useEffect(() => {
        fetchIssues();
    }, [fetchIssues]);

    const getIcon = (type: string) => {
        return type === "error" ? (
            <AlertCircle className="h-4 w-4 text-destructive" />
        ) : (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
        );
    };

    const getCategoryColor = (category: string) => {
        switch (category) {
            case "timeline": return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300";
            case "plot": return "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300";
            case "pacing": return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300";
            default: return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300";
        }
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                        一致性检查
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        自动检测潜在的剧情漏洞、时间线冲突和未完成项
                    </p>
                </div>
                <Button size="sm" variant="outline" onClick={fetchIssues} disabled={isLoading} className="h-8 text-xs">
                    <RefreshCcw className={cn("h-3.5 w-3.5 mr-2", isLoading && "animate-spin")} />
                    重新检查
                </Button>
            </div>

            {/* Results */}
            {isLoading ? (
                <div className="text-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                    <p className="text-muted-foreground text-sm">正在分析故事数据...</p>
                </div>
            ) : issues.length === 0 ? (
                <div className="text-center py-8 rounded-xl border border-dashed bg-green-50/50 border-green-200">
                    <CheckCircle className="h-10 w-10 text-green-500 mx-auto mb-2" />
                    <h4 className="text-sm font-medium text-green-700">完美！未发现一致性问题</h4>
                    <p className="text-xs text-muted-foreground mt-1">您的系列设定看起来非常连贯。</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* Compact Summary Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                            const count = issues.filter(i => i.category === key).length;
                            return (
                                <div key={key} className={cn(
                                    "px-3 py-2 rounded-lg border flex items-center justify-between",
                                    count > 0 ? "bg-card border-border" : "bg-muted/20 opacity-60 border-transparent"
                                )}>
                                    <div className="text-xs text-muted-foreground">{label}</div>
                                    <div className={cn("text-base font-bold", count > 0 ? "text-foreground" : "text-muted-foreground")}>{count}</div>
                                </div>
                            );
                        })}
                    </div>

                    <ScrollArea className="h-[400px] pr-4">
                        <div className="space-y-2">
                            {issues.map((issue) => (
                                <div key={issue.id} className="p-3 rounded-lg border bg-card hover:border-primary/30 transition-colors group">
                                    <div className="flex items-start gap-3">
                                        <div className={cn(
                                            "mt-0.5 p-1.5 rounded-md border flex-shrink-0",
                                            issue.type === "error" ? "bg-red-50 border-red-100 dark:bg-red-900/10 dark:border-red-900/30" : "bg-amber-50 border-amber-100 dark:bg-amber-900/10 dark:border-amber-900/30"
                                        )}>
                                            {getIcon(issue.type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={cn("text-[10px] px-1.5 py-0 rounded-full font-medium", getCategoryColor(issue.category))}>
                                                    {CATEGORY_LABELS[issue.category as keyof typeof CATEGORY_LABELS]}
                                                </span>
                                                <h4 className="font-medium text-xs text-foreground truncate">{issue.title}</h4>
                                            </div>
                                            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 group-hover:line-clamp-none transition-all">
                                                {issue.description}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            )}
        </div>
    );
}

