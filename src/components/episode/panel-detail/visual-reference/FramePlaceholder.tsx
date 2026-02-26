import type { ReactNode } from "react";
import { useRef } from "react";
import { Upload, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { ReferenceFrameData, FrameActionHandlers, FrameLoadingState } from "./types";
import { STATUS_LABELS } from "./constants";
import { FrameHistoryButton } from "./FrameHistoryButton";

interface FramePlaceholderProps {
    frame: ReferenceFrameData;
    handlers: FrameActionHandlers;
    loadingState: FrameLoadingState;
    generateControl?: ReactNode;
    showInlineHistory?: boolean;
}

export function FramePlaceholder({
    frame,
    handlers,
    loadingState,
    generateControl,
    showInlineHistory = true,
}: FramePlaceholderProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const isLoading = loadingState.isUploading || loadingState.isGenerating;

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !handlers.onUpload) return;

        await handlers.onUpload(file);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    return (
        <div
            className={cn(
                "rounded-md border-2 border-dashed p-3 text-center min-h-[100px] flex flex-col items-center justify-center",
                frame.isSupported
                    ? "border-border/40 bg-muted/5 opacity-60"
                    : "border-border/30 bg-muted/3 opacity-40"
            )}
        >
            <p className={cn("text-[10px] font-medium", frame.isSupported ? "text-muted-foreground/70" : "text-muted-foreground/50")}>
                暂无{frame.emptyLabel || frame.label}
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

                    {frame.canGenerate && !generateControl && (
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
                    {frame.canGenerate && generateControl}

                    {showInlineHistory && handlers.onHistory && (
                        <FrameHistoryButton
                            onClick={handlers.onHistory}
                            variant="inline"
                        />
                    )}
                </div>
            )}
        </div>
    );
}
