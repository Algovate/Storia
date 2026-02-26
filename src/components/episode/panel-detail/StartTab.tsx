"use client";

import type { Panel } from "@/types/episode";
import { IsolatedReferenceFrame } from "./visual-reference/IsolatedReferenceFrame";
import { CinematicSection } from "./sections/CinematicSection";
import { StartFrameDescriptionSection } from "./sections/StartFrameDescriptionSection";
import { FxSection } from "./sections/FxSection";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

interface StartTabProps {
    panel: Panel;
    episodeId: string;
    episodeImageModel?: string;
    onPanelChange: (field: string, value: string, targetPanelId?: string) => void;
    onPanelUpdate?: (updates: Partial<Panel>) => Promise<void>;
    // Visual Reference Props
    videoModel?: string | null;
    modelCapabilities?: VideoModelCapabilities | null;
    onStartFrameChange?: (url: string | null) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
}

export function StartTab({
    panel,
    episodeId,
    episodeImageModel,
    onPanelChange,
    onPanelUpdate,
    videoModel,
    modelCapabilities,
    onStartFrameChange,
    onOpenImageLightbox,
}: StartTabProps) {
    return (
        <div className="h-full flex flex-col pt-4">
            <div className="flex-1 overflow-y-auto px-3 pb-4">
                {/* Visual Reference: Start Frame */}
                {modelCapabilities?.supportsStartFrame !== false && (
                    <div className="mb-4">
                        <IsolatedReferenceFrame
                            frameType="start"
                            panel={panel}
                            episodeId={episodeId}
                            videoModel={videoModel}
                            modelCapabilities={modelCapabilities}
                            onStartFrameChange={onStartFrameChange}
                            onOpenImageLightbox={onOpenImageLightbox}
                            episodeImageModel={episodeImageModel}
                            onPanelUpdate={onPanelUpdate}
                        />
                    </div>
                )}

                <div className="pb-4 shrink-0">
                    <StartFrameDescriptionSection panel={panel} onPanelChange={onPanelChange} />
                </div>

                <div className="pt-2">
                    <div className="flex flex-wrap items-center gap-6 border rounded-lg bg-card shadow-sm px-4 py-3">
                        <div className="flex-1 min-w-fit">
                            <CinematicSection panel={panel} onPanelChange={onPanelChange} />
                        </div>
                        <div className="hidden md:block w-px h-10 bg-border/60 shrink-0" />
                        <div className="shrink-0 min-w-fit pr-2">
                            <FxSection panel={panel} onPanelChange={onPanelChange} hideSlider={true} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
