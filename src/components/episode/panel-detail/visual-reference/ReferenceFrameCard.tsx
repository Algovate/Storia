/**
 * Reference Frame Card Component
 * 
 * Displays a single visual reference frame (start/end/grid) with its status,
 * upload/generation controls, and preview functionality.
 */

import { useRef } from "react";
import Image from "next/image";
import { Upload, Sparkles, RefreshCw, Loader2, Maximize2, History } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { ReferenceFrameData, FrameActionHandlers, FrameLoadingState } from "./types";

interface ReferenceFrameCardProps {
    frame: ReferenceFrameData;
    handlers: FrameActionHandlers;
    loadingState: FrameLoadingState;
}

const FRAME_COLORS = {
    start: {
        border: 'border-blue-500/60',
        bg: 'bg-blue-50/30 dark:bg-blue-950/20',
        text: 'text-blue-700 dark:text-blue-300',
        subtext: 'text-blue-600/70 dark:text-blue-400/70',
    },
    end: {
        border: 'border-purple-500/60',
        bg: 'bg-purple-50/30 dark:bg-purple-950/20',
        text: 'text-purple-700 dark:text-purple-300',
        subtext: 'text-purple-600/70 dark:text-purple-400/70',
    },
    grid: {
        border: 'border-indigo-500/60',
        bg: 'bg-indigo-50/30 dark:bg-indigo-950/20',
        text: 'text-indigo-700 dark:text-indigo-300',
        subtext: 'text-indigo-600/70 dark:text-indigo-400/70',
    },
};

const STATUS_LABELS = {
    active: '已激活',
    inactive: '未激活',
    disabled: '模型不支持',
};

// Helper component for History Button
function FrameHistoryButton({ onClick, className, variant = "inline" }: { onClick: () => void, className?: string, variant?: "overlay" | "inline" }) {
    if (variant === "overlay") {
        return (
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onClick();
                }}
                className={cn(
                    "absolute top-1.5 right-1.5 p-1 bg-black/40 hover:bg-black/60 backdrop-blur-sm rounded-md opacity-0 group-hover:opacity-100 transition-opacity",
                    className
                )}
                title="历史记录"
            >
                <History className="h-3 w-3 text-white/90" />
            </button>
        );
    }

    return (
        <button
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            className={cn(
                "px-2.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors flex items-center gap-1",
                className
            )}
            title="历史记录"
        >
            <History className="h-3 w-3" />
            <span>历史</span>
        </button>
    );
}

export function ReferenceFrameCard({ frame, handlers, loadingState }: ReferenceFrameCardProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const colors = FRAME_COLORS[frame.type];
    const hasImage = !!frame.imageUrl;
    const isDisabled = !frame.isSupported;
    const isLoading = loadingState.isUploading || loadingState.isGenerating;

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !handlers.onUpload) return;

        await handlers.onUpload(file);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();

        if (frame.imageUrl && handlers.onPreview) {
            handlers.onPreview(frame.imageUrl, frame.label);
        }
    };

    return (
        <div className="flex flex-col">
            {hasImage ? (
                <>
                    {/* Image Display */}
                    <div
                        className={cn(
                            "rounded-md border-2 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all",
                            isDisabled ? "border-border/30 opacity-60" : colors.border
                        )}
                    >
                        <div
                            className="relative group cursor-pointer"
                            onClick={handlePreviewClick}
                        >
                            <div className="w-full aspect-[16/9] relative">
                                <Image
                                    src={frame.imageUrl!}
                                    alt={frame.label}
                                    fill
                                    className="object-cover"
                                    sizes="(max-width: 1024px) 33vw, 200px"
                                    unoptimized
                                    priority={frame.type === 'start'} // Prioritize start frame for LCP optimization
                                />
                                {/* Hover overlay */}
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                    <Maximize2 className="h-4 w-4 text-white" />
                                </div>
                            </div>

                            {/* Disabled badge */}
                            {isDisabled && (
                                <div className="absolute top-1.5 right-1.5 px-2 py-0.5 bg-red-500/90 text-white text-[9px] font-semibold rounded">
                                    已禁用
                                </div>
                            )}

                            {/* History Button Overlay */}
                            {handlers.onHistory && (
                                <FrameHistoryButton
                                    onClick={handlers.onHistory}
                                    variant="overlay"
                                />
                            )}
                        </div>

                        {/* Status bar */}
                        <div className={cn("p-1.5", isDisabled ? "bg-muted/20" : colors.bg)}>
                            <div className="flex items-center gap-1.5">
                                <span className={cn("text-[10px] font-semibold", isDisabled ? "text-muted-foreground" : colors.text)}>
                                    {frame.label}{isDisabled && '（仅参考）'}
                                </span>
                                <span className={cn("text-[9px]", isDisabled ? "text-muted-foreground/70" : colors.subtext)}>
                                    {STATUS_LABELS[frame.status]}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Action buttons - only show if frame is supported */}
                    {frame.isSupported && (frame.canUpload || frame.canGenerate) && (
                        <div className="flex gap-1 mt-1.5">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileSelect}
                                className="hidden"
                            />

                            {frame.canUpload && (
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isLoading}
                                    className="flex-1 px-1.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                                    title="上传图片"
                                >
                                    {loadingState.isUploading ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <Upload className="h-3 w-3" />
                                    )}
                                </button>
                            )}

                            {frame.canGenerate && (
                                <button
                                    onClick={handlers.onGenerate}
                                    onContextMenu={(e) => {
                                        if (handlers.onDryRun) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handlers.onDryRun();
                                        }
                                    }}
                                    disabled={isLoading || (frame.type === 'end' && !frame.isSupported)}
                                    className="flex-1 px-1.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
                                    title={handlers.onDryRun ? "重新生成 (右键 Dry Run)" : "重新生成"}
                                >
                                    {loadingState.isGenerating ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <RefreshCw className="h-3 w-3" />
                                    )}
                                </button>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <>
                    {/* Empty state */}
                    <div
                        className={cn(
                            "rounded-md border-2 border-dashed p-3 text-center min-h-[100px] flex flex-col items-center justify-center",
                            frame.isSupported
                                ? "border-border/40 bg-muted/5 opacity-60"
                                : "border-border/30 bg-muted/3 opacity-40"
                        )}
                    >
                        <p className={cn("text-[10px] font-medium", frame.isSupported ? "text-muted-foreground/70" : "text-muted-foreground/50")}>
                            暂无{frame.label}
                        </p>
                        <p className={cn("text-[9px] mt-0.5", frame.isSupported ? "text-muted-foreground/50" : "text-muted-foreground/40")}>
                            {frame.isSupported ? STATUS_LABELS.inactive : STATUS_LABELS.disabled}
                        </p>

                        {/* Action buttons - only show if frame is supported */}
                        {frame.isSupported && (frame.canUpload || frame.canGenerate) && (
                            <div className="flex gap-1.5 mt-2">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                />

                                {frame.canUpload && (
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isLoading}
                                        className="px-2.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                    >
                                        {loadingState.isUploading ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <Upload className="h-3 w-3" />
                                        )}
                                        <span>上传</span>
                                    </button>
                                )}

                                {frame.canGenerate && (
                                    <button
                                        onClick={handlers.onGenerate}
                                        onContextMenu={(e) => {
                                            if (handlers.onDryRun) {
                                                e.preventDefault();
                                                handlers.onDryRun();
                                            }
                                        }}
                                        disabled={isLoading || (frame.type === 'end' && !frame.isSupported)}
                                        className="px-2.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                        title={handlers.onDryRun ? "生成 (右键 Dry Run)" : "生成"}
                                    >
                                        {loadingState.isGenerating ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <Sparkles className="h-3 w-3" />
                                        )}
                                        <span>生成</span>
                                    </button>
                                )}

                                {handlers.onHistory && (
                                    <FrameHistoryButton
                                        onClick={handlers.onHistory}
                                        variant="inline"
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </>
            )
            }
        </div >
    );
}
