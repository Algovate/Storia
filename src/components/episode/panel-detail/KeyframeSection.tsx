import { useState, useRef } from "react";
import { Lock } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { ContinuationChainContext } from "@/types/chain";
import { ChainWarning } from "./ChainWarning";
import { FrameDisplay } from "./FrameDisplay";
import { FrameUploadButton } from "./FrameUploadButton";
import { EndFrameGenerator } from "./EndFrameGenerator";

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
    const previousEndFrameUrl = previousPanel?.endImageUrl ?? null;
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
                            <ChainWarning
                                message="前序分镜缺失结束帧"
                                detail="无法建立连续动作"
                            />
                        ) : (
                            <FrameDisplay
                                imageUrl={previousEndFrameUrl}
                                alt="Locked Start frame"
                                isLocked
                                onPreview={onPreviewImageChange}
                            />
                        )
                    ) : (
                        // Standard Start Frame Logic
                        panel.imageUrl ? (
                            <FrameDisplay
                                imageUrl={panel.imageUrl}
                                alt="Start frame"
                                onPreview={onPreviewImageChange}
                                onRemove={() => onStartFrameChange?.(null)}
                            />
                        ) : (
                            <FrameUploadButton
                                onUpload={handleStartUpload}
                                isLoading={isUploadingStart}
                                type="start"
                                fileInputRef={startFileInputRef}
                            />
                        )
                    )}
                </div>

                {/* End Frame */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between pl-1 h-[15px]">
                        <span className="text-[10px] text-muted-foreground">结束帧 (可选)</span>
                    </div>

                    {endFrameUrl ? (
                        <FrameDisplay
                            imageUrl={endFrameUrl}
                            alt="End frame"
                            isEndFrame
                            onPreview={onPreviewImageChange}
                            onRemove={() => onEndFrameChange?.(null)}
                            onInsert={onInsertPanel}
                        />
                    ) : (
                        <div className="grid grid-cols-2 gap-1.5 aspect-video">
                            <FrameUploadButton
                                onUpload={handleEndUpload}
                                isLoading={isUploadingEnd}
                                type="end"
                                fileInputRef={endFileInputRef}
                            />
                            {onGenerateEndFrame && videoModel && (
                                <EndFrameGenerator
                                    onGenerate={onGenerateEndFrame}
                                    isGenerating={isGeneratingEndFrame || false}
                                    videoModel={videoModel}
                                />
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
