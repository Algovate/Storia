"use client";

import { useState, useEffect, useCallback } from "react";
import {
    AlertCircle,
    AlertTriangle,
    Info,
    RefreshCw,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui";
import Link from "next/link";

type IssueSeverity = "blocking" | "warning" | "suggestion";
type IssueCategory = "timeline" | "plot" | "character" | "pacing" | "completeness" | "continuity";

interface ConsistencyIssue {
    id: string;
    severity: IssueSeverity;
    category: IssueCategory;
    title: string;
    description: string;
    entityType?: "brief" | "thread" | "character" | "scene" | "element" | "event";
    entityId?: string;
    episodeNumber?: number;
    suggestion?: string;
}

interface ConsistencySummary {
    total: number;
    blocking: number;
    warning: number;
    suggestion: number;
    byCategory: Record<IssueCategory, number>;
}

interface ConsistencyReportPanelProps {
    seriesId: string;
}

const SEVERITY_CONFIG: Record<IssueSeverity, {
    icon: React.ReactNode;
    label: string;
    color: string;
    bgColor: string;
}> = {
    blocking: {
        icon: <AlertCircle className="h-4 w-4" />,
        label: "阻断",
        color: "text-red-500",
        bgColor: "bg-red-50 dark:bg-red-950/30"
    },
    warning: {
        icon: <AlertTriangle className="h-4 w-4" />,
        label: "警告",
        color: "text-amber-500",
        bgColor: "bg-amber-50 dark:bg-amber-950/30"
    },
    suggestion: {
        icon: <Info className="h-4 w-4" />,
        label: "建议",
        color: "text-blue-500",
        bgColor: "bg-blue-50 dark:bg-blue-950/30"
    },
};

const CATEGORY_LABELS: Record<IssueCategory, string> = {
    timeline: "时间线",
    plot: "剧情线",
    character: "角色",
    pacing: "节奏",
    completeness: "完整性",
    continuity: "连贯性",
};

export function ConsistencyReportPanel({ seriesId }: ConsistencyReportPanelProps) {
    const [issues, setIssues] = useState<ConsistencyIssue[]>([]);
    const [summary, setSummary] = useState<ConsistencySummary | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [lastChecked, setLastChecked] = useState<string | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<IssueCategory | "all">("all");

    const fetchReport = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/consistency`);
            if (res.ok) {
                const data = await res.json();
                setIssues(data.issues || []);
                setSummary(data.summary || null);
                setLastChecked(data.checkedAt || new Date().toISOString());
            }
        } catch (error) {
            console.error("Failed to fetch consistency report:", error);
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const filteredIssues = selectedCategory === "all"
        ? issues
        : issues.filter(issue => issue.category === selectedCategory);

    // Group issues by severity
    const groupedIssues = {
        blocking: filteredIssues.filter(i => i.severity === "blocking"),
        warning: filteredIssues.filter(i => i.severity === "warning"),
        suggestion: filteredIssues.filter(i => i.severity === "suggestion"),
    };

    if (!isExpanded) {
        return (
            <div className="border rounded-xl p-6 bg-card">
                <div className="flex justify-between items-start">
                    <div>
                        <h3 className="font-medium text-lg mb-1">连贯性检查</h3>
                        <p className="text-sm text-muted-foreground">
                            检测时间线冲突、剧情遗漏和内容重复
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {summary && (
                            <div className="flex items-center gap-3 mr-4">
                                {summary.blocking > 0 && (
                                    <span className="flex items-center gap-1 text-sm text-red-500">
                                        <AlertCircle className="h-4 w-4" />
                                        {summary.blocking}
                                    </span>
                                )}
                                {summary.warning > 0 && (
                                    <span className="flex items-center gap-1 text-sm text-amber-500">
                                        <AlertTriangle className="h-4 w-4" />
                                        {summary.warning}
                                    </span>
                                )}
                                {summary.suggestion > 0 && (
                                    <span className="flex items-center gap-1 text-sm text-blue-500">
                                        <Info className="h-4 w-4" />
                                        {summary.suggestion}
                                    </span>
                                )}
                                {summary.total === 0 && (
                                    <span className="flex items-center gap-1 text-sm text-green-500">
                                        <CheckCircle2 className="h-4 w-4" />
                                        无问题
                                    </span>
                                )}
                            </div>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchReport}
                            disabled={isLoading}
                        >
                            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setIsExpanded(true)}>
                            <ChevronDown className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="border rounded-xl p-6 bg-card space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h3 className="font-medium text-lg mb-1">连贯性检查</h3>
                    <p className="text-sm text-muted-foreground">
                        {lastChecked && `上次检查: ${new Date(lastChecked).toLocaleString("zh-CN")}`}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchReport}
                        disabled={isLoading}
                    >
                        <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
                        刷新
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setIsExpanded(false)}>
                        <ChevronUp className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Summary */}
            {summary && (
                <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                    {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map(category => (
                        <button
                            key={category}
                            onClick={() => setSelectedCategory(
                                selectedCategory === category ? "all" : category
                            )}
                            className={`p-3 rounded-lg text-center transition-colors ${selectedCategory === category
                                    ? "bg-primary/10 border-primary border"
                                    : "bg-muted/50 hover:bg-muted"
                                }`}
                        >
                            <div className="text-lg font-semibold">
                                {summary.byCategory[category] || 0}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                {CATEGORY_LABELS[category]}
                            </div>
                        </button>
                    ))}
                </div>
            )}

            {/* Issues by Severity */}
            {isLoading ? (
                <div className="flex justify-center py-8">
                    <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            ) : filteredIssues.length === 0 ? (
                <div className="text-center py-8">
                    <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-4" />
                    <p className="text-muted-foreground">
                        {selectedCategory === "all" ? "未发现任何问题" : `${CATEGORY_LABELS[selectedCategory as IssueCategory]}类别无问题`}
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {(["blocking", "warning", "suggestion"] as IssueSeverity[]).map(severity => {
                        const sevIssues = groupedIssues[severity];
                        if (sevIssues.length === 0) return null;

                        const config = SEVERITY_CONFIG[severity];
                        return (
                            <div key={severity}>
                                <div className={`flex items-center gap-2 mb-3 ${config.color}`}>
                                    {config.icon}
                                    <span className="font-medium">
                                        {config.label} ({sevIssues.length})
                                    </span>
                                </div>
                                <div className="space-y-2">
                                    {sevIssues.map(issue => (
                                        <div
                                            key={issue.id}
                                            className={`p-4 rounded-lg ${config.bgColor}`}
                                        >
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-xs px-2 py-0.5 rounded bg-muted">
                                                            {CATEGORY_LABELS[issue.category]}
                                                        </span>
                                                        {issue.episodeNumber && (
                                                            <span className="text-xs text-muted-foreground">
                                                                第 {issue.episodeNumber} 集
                                                            </span>
                                                        )}
                                                    </div>
                                                    <h4 className="font-medium mb-1">{issue.title}</h4>
                                                    <p className="text-sm text-muted-foreground">
                                                        {issue.description}
                                                    </p>
                                                    {issue.suggestion && (
                                                        <p className="text-sm mt-2 text-foreground/70">
                                                            💡 {issue.suggestion}
                                                        </p>
                                                    )}
                                                </div>
                                                {issue.entityId && issue.entityType && (
                                                    <Link
                                                        href={getEntityLink(seriesId, issue.entityType, issue.entityId)}
                                                        className="text-primary hover:underline flex items-center gap-1 text-sm"
                                                    >
                                                        查看
                                                        <ExternalLink className="h-3 w-3" />
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function getEntityLink(seriesId: string, entityType: string, entityId: string): string {
    switch (entityType) {
        case "thread":
            return `/series/${seriesId}?tab=settings&section=plotThreads&id=${entityId}`;
        case "character":
            return `/series/${seriesId}/characters/${entityId}`;
        case "element":
            return `/series/${seriesId}?tab=settings&section=elements&id=${entityId}`;
        case "brief":
            return `/series/${seriesId}?tab=planning&brief=${entityId}`;
        default:
            return `/series/${seriesId}`;
    }
}
