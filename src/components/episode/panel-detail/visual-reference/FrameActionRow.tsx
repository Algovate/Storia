import type { ReactNode } from "react";
import { useRef } from "react";
import { Upload, Sparkles, RefreshCw, Loader2 } from "lucide-react";
import type { ReferenceFrameData, FrameActionHandlers, FrameLoadingState } from "./types";

interface FrameActionRowProps {
    frame: ReferenceFrameData;
    handlers: FrameActionHandlers;
    loadingState: FrameLoadingState;
    generateControl?: ReactNode;
}

export function FrameActionRow({ frame, handlers, loadingState, generateControl }: FrameActionRowProps) {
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

    if (!frame.isSupported || (!frame.canUpload && !frame.canGenerate)) {
        return null;
    }

    return (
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

            {frame.canGenerate && !generateControl && (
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
            {frame.canGenerate && generateControl && (
                <div className="flex-1">
                    {generateControl}
                </div>
            )}
        </div>
    );
}
