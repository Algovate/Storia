"use client";

import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Info, Loader2, CheckCircle2, XCircle, AlertCircle, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PANEL_STATUS_CONFIG } from "@/lib/constants";
import type { Panel } from "@/types/project";

interface InfoTabProps {
    panel: Panel;
    hasImage: boolean;
    canManuallyApprove: boolean;
    onApprove?: () => Promise<void>;
    isApproving?: boolean;
}

export function InfoTab({
    panel,
    canManuallyApprove,
    onApprove,
    isApproving = false,
}: InfoTabProps) {
    return (
        <div className="space-y-2.5">
            {/* Status Card */}
            <Card className="border shadow-sm">
                <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Info className="h-3 w-3" />
                            状态
                        </label>
                        <Badge
                            variant="secondary"
                            className={cn(
                                PANEL_STATUS_CONFIG[panel.status]?.color || "bg-gray-400",
                                "text-white"
                            )}
                        >
                            {PANEL_STATUS_CONFIG[panel.status]?.label || panel.status}
                        </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                        {panel.status === "PENDING" && "等待生成"}
                        {panel.status === "GENERATING" && "正在生成中"}
                        {panel.status === "CHECKING" && "一致性检测中"}
                        {panel.status === "APPROVED" && "已通过一致性检测"}
                        {panel.status === "REJECTED" && "未通过一致性检测，需要重试"}
                        {panel.status === "FAILED" && "图片生成失败，请查看错误信息并重试"}
                    </p>
                    {(panel.status === "FAILED" || panel.status === "REJECTED" || (panel.status === "APPROVED" && panel.errorMessage?.includes("一致性"))) && panel.errorMessage && (
                        <div className={cn(
                            "mt-1.5 p-2 rounded-md border",
                            panel.status === "FAILED"
                                ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                                : panel.status === "REJECTED"
                                    ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800"
                                    : "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                        )}>
                            <p className={cn(
                                "text-[11px] font-medium mb-1",
                                panel.status === "FAILED"
                                    ? "text-red-800 dark:text-red-200"
                                    : panel.status === "REJECTED"
                                        ? "text-yellow-800 dark:text-yellow-200"
                                        : "text-green-800 dark:text-green-200"
                            )}>
                                {panel.status === "FAILED" ? "错误信息：" : (panel.status === "REJECTED" ? "未通过原因：" : "一致性检测信息：")}
                            </p>
                            <p className={cn(
                                "text-[11px]",
                                panel.status === "FAILED"
                                    ? "text-red-700 dark:text-red-300"
                                    : panel.status === "REJECTED"
                                        ? "text-yellow-700 dark:text-yellow-300"
                                        : "text-green-700 dark:text-green-300"
                            )}>
                                {panel.errorMessage}
                            </p>
                        </div>
                    )}
                    {/* Manual Approval Button */}
                    {canManuallyApprove && (
                        <div className="mt-1.5 pt-1.5 border-t">
                            <Button
                                onClick={onApprove}
                                disabled={isApproving}
                                variant="default"
                                size="sm"
                                className="w-full bg-green-600 hover:bg-green-700 text-white h-8"
                            >
                                {isApproving ? (
                                    <>
                                        <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                                        批准中...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-3 w-3 mr-1.5" />
                                        手动批准通过
                                    </>
                                )}
                            </Button>
                            <p className="text-[10px] text-muted-foreground mt-1 text-center">
                                手动批准将忽略一致性检查结果
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Generation History */}
            {panel.generations && panel.generations.length > 0 && (
                <Card className="border shadow-sm">
                    <CardContent className="p-3">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1.5">
                            <Wand2 className="h-3 w-3" />
                            生成历史 ({panel.generations.length} 次尝试)
                        </label>
                        <div className="space-y-1 max-h-[200px] overflow-y-auto">
                            {panel.generations.map((gen) => (
                                <div
                                    key={gen.id}
                                    className="flex items-center gap-2 p-1 rounded border bg-muted/30"
                                >
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-0.5">
                                            <span className="text-xs font-mono text-muted-foreground">
                                                尝试 #{gen.attemptNumber}
                                            </span>
                                            <Badge
                                                variant="secondary"
                                                className={cn(
                                                    "text-xs",
                                                    gen.status === "SUCCESS" && "bg-green-500/10 text-green-600",
                                                    gen.status === "FAILED" && "bg-red-500/10 text-red-600",
                                                    gen.status === "RETRY" && "bg-yellow-500/10 text-yellow-600"
                                                )}
                                            >
                                                {gen.status === "SUCCESS" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                                {gen.status === "FAILED" && <XCircle className="h-3 w-3 mr-1" />}
                                                {gen.status === "RETRY" && <AlertCircle className="h-3 w-3 mr-1" />}
                                                {gen.status}
                                            </Badge>
                                        </div>
                                        {typeof gen.similarityScore === 'number' && (
                                            <div className="text-[11px] text-muted-foreground">
                                                相似度: {(gen.similarityScore * 100).toFixed(1)}%
                                            </div>
                                        )}
                                        {gen.errorMessage && (
                                            <div className="text-[11px] text-red-600 mt-1">
                                                {gen.errorMessage}
                                            </div>
                                        )}
                                        <div className="text-[11px] text-muted-foreground mt-1">
                                            {new Date(gen.createdAt).toLocaleString("zh-CN")}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Metadata */}
            <Card className="border shadow-sm">
                <CardContent className="p-3">
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                        元数据
                    </label>
                    <div className="space-y-1 text-xs">
                        {panel.createdAt && (
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">创建时间:</span>
                                <span>{new Date(panel.createdAt).toLocaleString("zh-CN")}</span>
                            </div>
                        )}
                        {panel.updatedAt && (
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">更新时间:</span>
                                <span>{new Date(panel.updatedAt).toLocaleString("zh-CN")}</span>
                            </div>
                        )}
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">分镜编号:</span>
                            <span className="font-mono">#{panel.order + 1}</span>
                        </div>
                        {panel.previousPanelId && (
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">前一分镜:</span>
                                <span className="font-mono text-xs">{panel.previousPanelId.slice(0, 8)}...</span>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
