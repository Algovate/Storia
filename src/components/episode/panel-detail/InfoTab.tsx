"use client";

import { useRef, useState } from "react";
import {
    Info,
    Wand2,
    CheckCircle2,
    XCircle,
    AlertCircle,
    Calendar,
    Link as LinkIcon,
    Loader2,
    ChevronDown,
    ChevronRight,
    Users,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent } from "@/components/ui";

import type { Panel, GenerationHistory, SeriesItem, EpisodeItem, Character } from "@/types/episode";
import { TraceabilitySection } from "./sections/TraceabilitySection";
import { ContextSummaryCard } from "./info-tab/ContextSummaryCard";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type StatusMessageVariant = "error" | "warning" | "success";

const PANEL_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
    PENDING: { label: "待生成", color: "bg-gray-400" },
    GENERATING: { label: "生成中", color: "bg-blue-500" },
    CHECKING: { label: "检查中", color: "bg-yellow-500" },
    APPROVED: { label: "已批准", color: "bg-green-500" },
    FAILED: { label: "失败", color: "bg-red-500" },
};
const STATUS_DESCRIPTIONS: Record<string, string> = {
    PENDING: "等待生成",
    GENERATING: "正在生成中",
    CHECKING: "一致性检测中",
    APPROVED: "已通过一致性检测",
    REJECTED: "未通过一致性检测，需要重试",
    FAILED: "图片生成失败，请查看错误信息并重试",
};

const STATUS_MESSAGE_STYLES: Record<StatusMessageVariant, { container: string; title: string; text: string }> = {
    error: {
        container: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
        title: "text-red-800 dark:text-red-200",
        text: "text-red-700 dark:text-red-300",
    },
    warning: {
        container: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800",
        title: "text-yellow-800 dark:text-yellow-200",
        text: "text-yellow-700 dark:text-yellow-300",
    },
    success: {
        container: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
        title: "text-green-800 dark:text-green-200",
        text: "text-green-700 dark:text-green-300",
    },
};

const STATUS_MESSAGE_LABELS: Record<StatusMessageVariant, string> = {
    error: "错误信息：",
    warning: "未通过原因：",
    success: "一致性检测信息：",
};

const GENERATION_STATUS_STYLES: Record<string, string> = {
    SUCCESS: "bg-green-500/10 text-green-600",
    FAILED: "bg-red-500/10 text-red-600",
    RETRY: "bg-yellow-500/10 text-yellow-600",
};

function getStatusMessageVariant(status: string): StatusMessageVariant {
    if (status === "FAILED") return "error";
    if (status === "REJECTED") return "warning";
    return "success";
}

function shouldShowErrorMessage(panel: Panel): boolean {
    if (!panel.errorMessage) return false;
    if (panel.status === "FAILED" || panel.status === "REJECTED") return true;
    if (panel.status === "APPROVED" && panel.errorMessage.includes("一致性")) return true;
    return false;
}

function formatDate(date: Date | string | undefined | null): string {
    if (!date) return "-";
    return new Date(date).toLocaleString("zh-CN");
}

// ---------------------------------------------------------------------------
// Collapsible Component
// ---------------------------------------------------------------------------

interface CollapsibleCardProps {
    title: React.ReactNode;
    children: React.ReactNode;
    defaultOpen?: boolean;
    icon?: React.ReactNode;
}

function CollapsibleCard({ title, children, defaultOpen = false, icon }: CollapsibleCardProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <Card className="border shadow-sm">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left"
            >
                <div className="flex items-center gap-1.5 overflow-hidden">
                    {icon && <span className="text-muted-foreground shrink-0">{icon}</span>}
                    <span className="text-xs font-medium text-muted-foreground truncate">{title}</span>
                </div>
                {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                )}
            </button>
            {isOpen && (
                <div className="border-t">
                    <CardContent className="p-3">
                        {children}
                    </CardContent>
                </div>
            )}
        </Card>
    );
}

// ---------------------------------------------------------------------------
// Sub-components as Collapsible Cards
// ---------------------------------------------------------------------------

function StatusCard({ panel, canManuallyApprove, onApprove, isApproving }: InfoTabProps) {
    const statusConfig = PANEL_STATUS_CONFIG[panel.status];
    const variant = getStatusMessageVariant(panel.status);
    const styles = STATUS_MESSAGE_STYLES[variant];

    return (
        <CollapsibleCard
            title={
                <div className="flex items-center gap-2">
                    <span>状态信息</span>
                    <Badge variant="secondary" className={cn("text-[10px] h-4 px-1", statusConfig?.color || "bg-gray-400", "text-white")}>
                        {statusConfig?.label || panel.status}
                    </Badge>
                </div>
            }
            icon={<Info className="h-3.5 w-3.5" />}
            defaultOpen={true}
        >
            <p className="text-[11px] text-muted-foreground">
                {STATUS_DESCRIPTIONS[panel.status] || ""}
            </p>

            {shouldShowErrorMessage(panel) && (
                <div className={cn("mt-1.5 p-2 rounded-md border", styles.container)}>
                    <p className={cn("text-[11px] font-medium mb-1", styles.title)}>
                        {STATUS_MESSAGE_LABELS[variant]}
                    </p>
                    <p className={cn("text-[11px]", styles.text)}>
                        {panel.errorMessage}
                    </p>
                </div>
            )}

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
        </CollapsibleCard>
    );
}

function GenerationHistoryItem({ gen }: { gen: GenerationHistory }) {
    const statusStyle = GENERATION_STATUS_STYLES[gen.status] || "";

    return (
        <div className="flex items-center gap-2 p-1 rounded border bg-muted/30">
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-mono text-muted-foreground">
                        尝试 #{gen.attemptNumber}
                    </span>
                    <Badge variant="secondary" className={cn("text-xs", statusStyle)}>
                        {gen.status === "SUCCESS" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                        {gen.status === "FAILED" && <XCircle className="h-3 w-3 mr-1" />}
                        {gen.status === "RETRY" && <AlertCircle className="h-3 w-3 mr-1" />}
                        {gen.status}
                    </Badge>
                </div>

                {typeof gen.similarityScore === "number" && (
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
                    {formatDate(gen.createdAt)}
                </div>
            </div>
        </div>
    );
}

function GenerationHistoryCard({ generations }: { generations: GenerationHistory[] }) {
    if (!generations.length) return null;

    return (
        <CollapsibleCard
            title={`生成历史 (${generations.length} 次尝试)`}
            icon={<Wand2 className="h-3.5 w-3.5" />}
        >
            <div className="space-y-1 max-h-[200px] overflow-y-auto">
                {generations.map((gen) => (
                    <GenerationHistoryItem key={gen.id} gen={gen} />
                ))}
            </div>
        </CollapsibleCard>
    );
}

function MetadataCard({ panel }: { panel: Panel }) {
    return (
        <CollapsibleCard
            title="元数据"
            icon={<Calendar className="h-3.5 w-3.5" />}
        >
            <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                    <span className="text-muted-foreground">创建时间:</span>
                    <span>{formatDate(panel.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">更新时间:</span>
                    <span>{formatDate(panel.updatedAt)}</span>
                </div>
                <div className="flex justify-between">
                    <span className="text-muted-foreground">分镜编号:</span>
                    <span className="font-mono">#{panel.order + 1}</span>
                </div>
            </div>
        </CollapsibleCard>
    );
}

function AIGenerationDetailsCard({ panel }: { panel: Panel }) {
    if (!panel.motionPrompt && !panel.shotSpecJson && !panel.imagePrompt && !panel.audioPrompt) return null;

    return (
        <CollapsibleCard
            title="AI 生成指令详情"
            icon={<Wand2 className="h-3.5 w-3.5" />}
        >
            <div className="space-y-3">
                {panel.motionPrompt && (
                    <div>
                        <span className="text-[10px] text-muted-foreground block mb-1">
                            动态提示词 (Motion Prompt)
                        </span>
                        <div className="bg-muted/30 rounded border p-2 text-[10px] font-mono whitespace-pre-wrap select-all">
                            {panel.motionPrompt}
                        </div>
                    </div>
                )}

                {panel.negativePrompt && (
                    <div>
                        <span className="text-[10px] text-muted-foreground block mb-1">
                            负面提示词 (Negative Prompt)
                        </span>
                        <div className="bg-muted/30 rounded border p-2 text-[10px] font-mono text-muted-foreground select-all">
                            {panel.negativePrompt}
                        </div>
                    </div>
                )}

                {panel.imagePrompt && (
                    <div>
                        <span className="text-[10px] text-muted-foreground block mb-1">
                            画面提示词 (Image Prompt)
                        </span>
                        <div className="bg-muted/30 rounded border p-2 text-[10px] font-mono whitespace-pre-wrap select-all">
                            {panel.imagePrompt}
                        </div>
                    </div>
                )}

                {panel.audioPrompt && (
                    <div>
                        <span className="text-[10px] text-muted-foreground block mb-1">
                            配音提示词 (Audio Prompt)
                        </span>
                        <div className="bg-muted/30 rounded border p-2 text-[10px] font-mono whitespace-pre-wrap select-all">
                            {panel.audioPrompt}
                        </div>
                    </div>
                )}
            </div>
        </CollapsibleCard>
    );
}

// ...

interface InfoTabProps {
    panel: Panel;
    canManuallyApprove: boolean;
    onApprove?: () => Promise<void>;
    isApproving?: boolean;
    onPanelChange?: (field: string, value: string) => void;
    seriesItems?: SeriesItem[];
    episodeItems?: EpisodeItem[];
    characters?: Character[];
}

// ...

export function InfoTab(props: InfoTabProps) {
    const { panel, onPanelChange, seriesItems = [], episodeItems = [], characters = [] } = props;

    // Handler for updating panel items
    const handleItemsChange = async (itemIds: string[]) => {
        try {
            const response = await fetch(
                `/api/episodes/${panel.episodeId}/panels/${panel.id}/items`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ itemIds })
                }
            );

            if (!response.ok) {
                throw new Error('Failed to update items');
            }

            // Reload page to reflect changes
            window.location.reload();
        } catch (error) {
            console.error('Error updating items:', error);
            // TODO: Show error toast notification
        }
    };

    return (
        <div className="space-y-2.5">
            <ContextSummaryCard
                panel={panel}
                characters={characters || []}
                seriesItems={seriesItems}
                episodeItems={episodeItems}
                onPanelChange={onPanelChange}
                onItemsChange={onPanelChange ? handleItemsChange : undefined}
            />


            <StatusCard {...props} />

            {onPanelChange && (
                <CollapsibleCard
                    title="来源与约束 (Traceability)"
                    icon={<LinkIcon className="h-3.5 w-3.5" />}
                    defaultOpen={true}
                >
                    <div className="-m-3 pt-3">
                        <TraceabilitySection
                            panel={panel}
                            onPanelChange={onPanelChange}
                        />
                    </div>
                </CollapsibleCard>
            )}

            <AIGenerationDetailsCard panel={panel} />

            {panel.generations && panel.generations.length > 0 && (
                <GenerationHistoryCard generations={panel.generations} />
            )}

            <MetadataCard panel={panel} />
        </div>
    );
}
