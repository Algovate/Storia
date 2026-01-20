"use client";

import { useState } from "react";
import Image from "next/image";
import {
    Wand2,
    CheckCircle2,
    XCircle,
    AlertCircle,
    Trash2,
    Check,
    Video,
    Image as ImageIcon,
    Loader2,
} from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button, Badge, Card, CardContent } from "@/components/ui";
import type { GenerationHistory, Panel } from "@/types/episode";

interface GenerationHistoryPanelProps {
    panel: Panel;
    generations: GenerationHistory[];
    onSelect?: (generationId: string, type: "image" | "video" | "aiVideo") => Promise<void>;
    onDelete?: (generationId: string) => Promise<void>;
    selectedImageGenerationId?: string | null;
    selectedVideoGenerationId?: string | null;
    selectedAiVideoGenerationId?: string | null;
}

const GENERATION_STATUS_STYLES: Record<string, string> = {
    SUCCESS: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    FAILED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    RETRY: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
};

function formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toLocaleString("zh-CN", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getGenerationTypeIcon(type: string) {
    if (type === "video" || type === "aiVideo") {
        return <Video className="h-3 w-3" />;
    }
    return <ImageIcon className="h-3 w-3" />;
}

function getGenerationTypeLabel(type: string): string {
    switch (type) {
        case "image":
            return "图像";
        case "video":
            return "视频（含音频）";
        case "aiVideo":
            return "AI视频（无声）";
        default:
            return type;
    }
}

export function GenerationHistoryPanel({
    panel,
    generations,
    onSelect,
    onDelete,
    selectedImageGenerationId,
    selectedVideoGenerationId,
    selectedAiVideoGenerationId,
}: GenerationHistoryPanelProps) {
    const [selectingId, setSelectingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [filterType, setFilterType] = useState<"all" | "image" | "video" | "aiVideo">("all");

    const filteredGenerations = filterType === "all"
        ? generations
        : generations.filter(g => g.generationType === filterType);

    const isSelected = (gen: GenerationHistory): boolean => {
        if (gen.generationType === "image") {
            return gen.id === selectedImageGenerationId;
        } else if (gen.generationType === "video") {
            return gen.id === selectedVideoGenerationId;
        } else if (gen.generationType === "aiVideo") {
            return gen.id === selectedAiVideoGenerationId;
        }
        return false;
    };

    const handleSelect = async (gen: GenerationHistory) => {
        if (!onSelect || gen.status !== "SUCCESS") return;
        setSelectingId(gen.id);
        try {
            await onSelect(gen.id, gen.generationType as "image" | "video" | "aiVideo");
        } finally {
            setSelectingId(null);
        }
    };

    const handleDelete = async (gen: GenerationHistory) => {
        if (!onDelete) return;
        if (!confirm(`确定要删除这次生成记录吗？${isSelected(gen) ? "\n注意：这是当前选中的版本，删除后将自动选择其他版本。" : ""}`)) {
            return;
        }
        setDeletingId(gen.id);
        try {
            await onDelete(gen.id);
        } finally {
            setDeletingId(null);
        }
    };

    if (generations.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-muted-foreground" />
                        <h3 className="text-sm font-medium">生成历史 ({generations.length})</h3>
                    </div>
                    <div className="flex gap-1">
                        <Button
                            variant={filterType === "all" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setFilterType("all")}
                            className="h-7 text-xs"
                        >
                            全部
                        </Button>
                        <Button
                            variant={filterType === "image" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setFilterType("image")}
                            className="h-7 text-xs"
                        >
                            图像
                        </Button>
                        <Button
                            variant={filterType === "video" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setFilterType("video")}
                            className="h-7 text-xs"
                        >
                            视频
                        </Button>
                    </div>
                </div>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {filteredGenerations.map((gen) => {
                        const selected = isSelected(gen);
                        const statusStyle = GENERATION_STATUS_STYLES[gen.status] || "";
                        const mediaUrl = gen.imageUrl || gen.videoUrl || gen.aiVideoUrl;

                        return (
                            <div
                                key={gen.id}
                                className={cn(
                                    "flex gap-3 p-2 rounded-lg border transition-colors",
                                    selected
                                        ? "bg-primary/10 border-primary"
                                        : "bg-muted/30 border-border hover:bg-muted/50"
                                )}
                            >
                                {/* Thumbnail/Preview */}
                                {mediaUrl && gen.status === "SUCCESS" && (
                                    <div className="relative w-16 h-16 rounded overflow-hidden border shrink-0">
                                        {gen.generationType === "image" ? (
                                            <Image
                                                src={mediaUrl}
                                                alt={`Generation ${gen.attemptNumber}`}
                                                fill
                                                className="object-cover"
                                                sizes="64px"
                                            />
                                        ) : (
                                            <div className="w-full h-full bg-muted flex items-center justify-center">
                                                <Video className="h-6 w-6 text-muted-foreground" />
                                            </div>
                                        )}
                                        {selected && (
                                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                                <CheckCircle2 className="h-5 w-5 text-primary" />
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Content */}
                                <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5">
                                            {getGenerationTypeIcon(gen.generationType || "image")}
                                            <span className="text-xs font-medium">
                                                {getGenerationTypeLabel(gen.generationType || "image")}
                                            </span>
                                        </div>
                                        <span className="text-xs font-mono text-muted-foreground">
                                            #{gen.attemptNumber}
                                        </span>
                                        <Badge variant="secondary" className={cn("text-xs", statusStyle)}>
                                            {gen.status === "SUCCESS" && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                            {gen.status === "FAILED" && <XCircle className="h-3 w-3 mr-1" />}
                                            {gen.status === "RETRY" && <AlertCircle className="h-3 w-3 mr-1" />}
                                            {gen.status}
                                        </Badge>
                                        {selected && (
                                            <Badge variant="default" className="text-xs">
                                                <Check className="h-3 w-3 mr-1" />
                                                已选中
                                            </Badge>
                                        )}
                                    </div>

                                    {typeof gen.similarityScore === "number" && (
                                        <div className="text-[11px] text-muted-foreground">
                                            相似度: {(gen.similarityScore * 100).toFixed(1)}%
                                        </div>
                                    )}

                                    {gen.errorMessage && (
                                        <div className="text-[11px] text-red-600 dark:text-red-400">
                                            {gen.errorMessage}
                                        </div>
                                    )}

                                    <div className="text-[11px] text-muted-foreground">
                                        {formatDate(gen.createdAt)}
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex flex-col gap-1 shrink-0">
                                    {gen.status === "SUCCESS" && onSelect && (
                                        <Button
                                            variant={selected ? "default" : "outline"}
                                            size="sm"
                                            onClick={() => handleSelect(gen)}
                                            disabled={selectingId === gen.id || selected}
                                            className="h-7 text-xs"
                                        >
                                            {selectingId === gen.id ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : selected ? (
                                                <>
                                                    <Check className="h-3 w-3 mr-1" />
                                                    已选中
                                                </>
                                            ) : (
                                                <>
                                                    <Check className="h-3 w-3 mr-1" />
                                                    使用
                                                </>
                                            )}
                                        </Button>
                                    )}
                                    {onDelete && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDelete(gen)}
                                            disabled={deletingId === gen.id}
                                            className="h-7 text-xs text-destructive hover:text-destructive"
                                        >
                                            {deletingId === gen.id ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : (
                                                <Trash2 className="h-3 w-3" />
                                            )}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}
