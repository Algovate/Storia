"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, AlertTriangle, CheckCircle, RefreshCcw, AlertCircle } from "lucide-react";
import { Button, useToast } from "@/components/ui";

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
            <AlertCircle className="h-5 w-5 text-destructive" />
        ) : (
            <AlertTriangle className="h-5 w-5 text-amber-500" />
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
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        一致性检查
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        自动检测潜在的剧情漏洞、时间线冲突和未完成项
                    </p>
                </div>
                <Button size="sm" variant="outline" onClick={fetchIssues} disabled={isLoading}>
                    <RefreshCcw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
                    重新检查
                </Button>
            </div>

            {/* Results */}
            {isLoading ? (
                <div className="text-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                    <p className="text-muted-foreground">正在分析故事数据...</p>
                </div>
            ) : issues.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-green-50/50 dark:bg-green-950/10 border-green-200 dark:border-green-900">
                    <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
                    <h4 className="text-lg font-medium text-green-700 dark:text-green-300">完美！未发现一致性问题</h4>
                    <p className="text-muted-foreground mt-1">您的系列设定看起来非常连贯。</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                            const count = issues.filter(i => i.category === key).length;
                            return (
                                <div key={key} className={`p-3 rounded-lg border ${count > 0 ? "bg-card" : "bg-muted/30 opacity-60"}`}>
                                    <div className="text-xs text-muted-foreground">{label}</div>
                                    <div className="text-2xl font-bold mt-1">{count}</div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="space-y-3">
                        {issues.map((issue) => (
                            <div key={issue.id} className="p-4 rounded-xl border bg-card hover:border-primary/30 transition-colors">
                                <div className="flex items-start gap-4">
                                    <div className={`mt-0.5 p-2 rounded-lg bg-background border ${issue.type === "error" ? "border-destructive/30" : "border-amber-200 dark:border-amber-900"
                                        }`}>
                                        {getIcon(issue.type)}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${getCategoryColor(issue.category)}`}>
                                                {CATEGORY_LABELS[issue.category as keyof typeof CATEGORY_LABELS]}
                                            </span>
                                        </div>
                                        <h4 className="font-medium text-sm text-foreground">{issue.title}</h4>
                                        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                                            {issue.description}
                                        </p>
                                    </div>
                                    {/* Action Button Placeholder 
                                    <Button size="sm" variant="ghost">修复</Button>
                                    */}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
