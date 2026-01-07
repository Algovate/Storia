import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, X, Loader2, Wand2, ArrowRight, Lock, GitBranch, AlertTriangle } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ContinuationChainContext } from "@/types/chain";
import { supportsEndFrame } from "@/lib/video/modelCapabilities";
import { isContinuationChain } from "@/lib/panels/chain";

interface KeyframeSectionProps {
    panel: Panel;
    previousPanel?: Panel | null;
    endFrameUrl?: string | null;
    videoModel?: string | null;
    onStartFrameChange?: (url: string | null) => void;
    onEndFrameChange?: (url: string | null) => void;
    onGenerateEndFrame?: () => void;
    isGeneratingEndFrame?: boolean;
    onInsertPanel?: (imageUrl: string) => void;
    onPreviewImageChange?: (url: string | null) => void;
    chainContext?: ContinuationChainContext | null;
}

export function KeyframeSection({
    panel,
    previousPanel,
    endFrameUrl,
    videoModel,
    onStartFrameChange,
    onEndFrameChange,
    onGenerateEndFrame,
    isGeneratingEndFrame,
    onInsertPanel,
    onPreviewImageChange,
    chainContext,
}: KeyframeSectionProps) {
    const hasImage = !!panel.imageUrl;
    const startFileInputRef = useRef<HTMLInputElement>(null);
    const endFileInputRef = useRef<HTMLInputElement>(null);
    const [isUploadingStart, setIsUploadingStart] = useState(false);
    const [isUploadingEnd, setIsUploadingEnd] = useState(false);

    // Chain Logic
    const isChainMember = chainContext?.isInChain && !chainContext.isChainHead;
    const previousEndFrameUrl = (previousPanel as any)?.endFrameUrl;
    const previousHasEndFrame = !!previousEndFrameUrl;

    const uploadImage = async (
        file: File,
        setUploading: React.Dispatch<React.SetStateAction<boolean>>,
        onSuccess?: (url: string) => void
    ) => {
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch(`/api/episodes/${panel.episodeId}/panels/${panel.id}/end-frame`, {
                method: "PUT",
                body: formData,
            });

            if (response.ok) {
                const { imageUrl } = await response.json();
                onSuccess?.(imageUrl);
            }
        } finally {
            setUploading(false);
        }
    };

    const handleStartUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) uploadImage(file, setIsUploadingStart, onStartFrameChange);
        if (startFileInputRef.current) startFileInputRef.current.value = "";
    };

    const handleEndUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) uploadImage(file, setIsUploadingEnd, onEndFrameChange);
        if (endFileInputRef.current) endFileInputRef.current.value = "";
    };

    const renderUploadTile = (
        onClick: () => void,
        isLoading: boolean,
        icon: React.ReactNode,
        label: string
    ) => (
        <button
            onClick={onClick}
            disabled={isLoading}
            className="flex-1 flex flex-col items-center justify-center rounded-md border border-dashed bg-card hover:bg-muted/50 transition-colors cursor-pointer group disabled:opacity-50 disabled:cursor-wait"
        >
            {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground mb-1" />
            ) : (
                icon
            )}
            <span className="text-[9px] text-muted-foreground">{label}</span>
        </button>
    );

    return (
        <div className="space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
                <div className="h-1 w-1 rounded-full bg-primary/50" />
                关键帧
            </h4>
            <div className="grid grid-cols-2 gap-3">
                {/* Start Frame */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1 h-[15px]">
                        <span className="text-[10px] text-muted-foreground">起始帧 (当前画面)</span>
                        {isChainMember && (
                            <div className="flex items-center gap-1 text-[9px] text-indigo-600 dark:text-indigo-400">
                                <Lock className="h-2.5 w-2.5" />
                                <span>锁定接续</span>
                            </div>
                        )}
                    </div>

                    {isChainMember ? (
                        // Locked Start Frame for Chain Member
                        !previousHasEndFrame ? (
                            <div className="relative aspect-video rounded-md border border-dashed border-red-300 bg-red-50 dark:bg-red-900/10 flex flex-col items-center justify-center gap-2 p-2 text-center text-red-600 dark:text-red-400">
                                <AlertTriangle className="h-5 w-5 opacity-80" />
                                <span className="text-[10px] font-medium">前序分镜缺失结束帧</span>
                                <span className="text-[9px] opacity-80">无法建立连续动作</span>
                            </div>
                        ) : (
                            <div
                                className="relative aspect-video rounded-md overflow-hidden border border-indigo-200 dark:border-indigo-800 bg-muted cursor-pointer"
                                onClick={() => onPreviewImageChange?.(previousEndFrameUrl || null)}
                            >
                                <Image
                                    src={previousEndFrameUrl || ""}
                                    alt="Locked Start frame"
                                    fill
                                    className="object-cover opacity-90"
                                    sizes="(max-width: 1024px) 100vw, 240px"
                                    priority
                                />
                                <div className="absolute inset-0 bg-indigo-500/5 pointer-events-none" />
                            </div>
                        )
                    ) : (
                        // Standard Start Frame Logic
                        panel.imageUrl ? (
                            <div
                                className="relative aspect-video rounded-md overflow-hidden border bg-muted cursor-pointer group"
                                onClick={() => onPreviewImageChange?.(null)}
                            >
                                <Image
                                    src={panel.imageUrl}
                                    alt="Start frame"
                                    fill
                                    className="object-cover"
                                    sizes="(max-width: 1024px) 100vw, 240px"
                                    priority
                                />
                                <input
                                    type="file"
                                    ref={startFileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleStartUpload}
                                />
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        startFileInputRef.current?.click();
                                    }}
                                    className="absolute bottom-1 left-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                                    title="上传新的起始帧"
                                >
                                    {isUploadingStart ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onStartFrameChange?.(null);
                                    }}
                                    className="absolute top-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                                    title="删除起始帧"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            </div>
                        ) : (
                            <div className="relative aspect-video rounded-md border border-dashed bg-muted/40 overflow-hidden">
                                <div className="absolute inset-0 flex gap-1.5 p-1.5">
                                    <input
                                        type="file"
                                        ref={startFileInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleStartUpload}
                                    />
                                    {renderUploadTile(
                                        () => startFileInputRef.current?.click(),
                                        isUploadingStart,
                                        <Upload className="h-4 w-4 text-muted-foreground group-hover:text-primary mb-1" />,
                                        "上传起始帧"
                                    )}
                                </div>
                            </div>
                        )
                    )}
                </div>

                {/* End Frame */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1 h-[15px]">
                        <span className="text-[10px] text-muted-foreground">结束帧 (可选)</span>
                    </div>
                    {!supportsEndFrame(videoModel) ? (
                        <div className="relative aspect-video rounded-md border border-dashed bg-muted/20 flex flex-col items-center justify-center gap-2 p-4 text-center">
                            <Lock className="h-4 w-4 text-muted-foreground/50" />
                            <span className="text-[10px] text-muted-foreground/70">当前模型不支持结束帧</span>
                        </div>
                    ) : !endFrameUrl ? (
                        <div className="relative aspect-video rounded-md border border-dashed bg-muted/40 overflow-hidden">
                            <div className="absolute inset-0 flex gap-1.5 p-1.5">
                                <input
                                    type="file"
                                    ref={endFileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleEndUpload}
                                />
                                {renderUploadTile(
                                    () => endFileInputRef.current?.click(),
                                    isUploadingEnd,
                                    <Upload className="h-4 w-4 text-muted-foreground group-hover:text-primary mb-1" />,
                                    "上传"
                                )}
                                {renderUploadTile(
                                    () => { if (hasImage) onGenerateEndFrame?.(); },
                                    !!isGeneratingEndFrame,
                                    <Wand2 className="h-4 w-4 text-muted-foreground group-hover:text-purple-500 mb-1" />,
                                    "智能生成"
                                )}
                            </div>
                        </div>
                    ) : (
                        <div
                            className="relative aspect-video rounded-md overflow-hidden border bg-muted group cursor-pointer"
                            onClick={() => onPreviewImageChange?.(endFrameUrl)}
                        >
                            <Image
                                src={endFrameUrl}
                                alt="End frame"
                                fill
                                className="object-cover"
                                sizes="(max-width: 1024px) 100vw, 240px"
                                priority
                            />
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onEndFrameChange?.(null);
                                }}
                                className="absolute top-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                            >
                                <X className="h-3 w-3" />
                            </button>
                            {onInsertPanel && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onInsertPanel(endFrameUrl);
                                    }}
                                    className="absolute bottom-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70 flex items-center gap-1 px-2"
                                    title="使用此帧作为下一个分镜的起始帧"
                                >
                                    <span className="text-[9px]">延续</span>
                                    <ArrowRight className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Chain End Frame Missing Warning (Member Panel) */}
            {isContinuationChain(panel, previousPanel || undefined) && panel.useEndFrame && !endFrameUrl && supportsEndFrame(videoModel) && (
                <div className="flex items-center gap-2 px-2 py-1.5 bg-orange-50 dark:bg-orange-950/30 rounded-md border border-orange-200 dark:border-orange-800">
                    <GitBranch className="h-3.5 w-3.5 text-orange-500 flex-shrink-0" />
                    <span className="text-xs text-orange-600 dark:text-orange-400">
                        延续链分镜建议使用结束帧以保证视频连贯性
                    </span>
                    {hasImage && onGenerateEndFrame && (
                        <button
                            onClick={onGenerateEndFrame}
                            disabled={isGeneratingEndFrame}
                            className="ml-auto text-[10px] px-2 py-0.5 bg-orange-500 hover:bg-orange-600 text-white rounded transition-colors disabled:opacity-50"
                        >
                            {isGeneratingEndFrame ? "生成中..." : "立即生成"}
                        </button>
                    )}
                </div>
            )}

        </div>
    );
}
