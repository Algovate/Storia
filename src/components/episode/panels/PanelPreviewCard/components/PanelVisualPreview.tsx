import Image from "next/image";
import { Loader2, XCircle } from "lucide-react";
import type { Panel } from "@/types/episode";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";
import { PanelNumberBadge } from "../../PanelNumberBadge";
import { PanelModelBadges } from "../../PanelModelBadges";
import { ScriptSummaryOverlay } from "./ScriptSummaryOverlay";

interface PanelVisualPreviewProps {
    panel: Panel;
    displayImageUrl: string;
    previewAspectRatio: string;
    isVideoPlaying: boolean;
    onSetVideoPlaying: (playing: boolean) => void;
    regeneratingPanel: string | null;
    episodeVideoModel?: string;
    episodeImageModel?: string;
    isSummaryVisible: boolean;
    onToggleSummary: () => void;
}

export function PanelVisualPreview({
    panel,
    displayImageUrl,
    previewAspectRatio,
    isVideoPlaying,
    onSetVideoPlaying,
    regeneratingPanel,
    episodeVideoModel,
    episodeImageModel,
    isSummaryVisible,
    onToggleSummary
}: PanelVisualPreviewProps) {
    return (
        <div
            className="relative w-full max-w-full max-h-full bg-black"
            style={{ aspectRatio: previewAspectRatio }}
        >
            {/* Video Player Overlay */}
            {isVideoPlaying && panel.videoUrl ? (
                <div className="absolute inset-0 z-20 bg-black flex items-center justify-center rounded-lg overflow-hidden">
                    <video
                        src={normalizeMediaUrl(panel.videoUrl) || panel.videoUrl}
                        className="w-full h-full object-contain"
                        controls
                        autoPlay
                        onEnded={() => onSetVideoPlaying(false)}
                    />
                    <button
                        className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 backdrop-blur-sm transition-colors"
                        onClick={() => onSetVideoPlaying(false)}
                    >
                        <XCircle className="h-5 w-5" />
                    </button>
                </div>
            ) : (
                <>
                    <Image
                        src={displayImageUrl}
                        alt={`Panel ${panel.order + 1} `}
                        fill
                        className="object-contain object-bottom"
                        sizes="(max-width: 768px) 100vw, 60vw"
                        priority
                    />
                    {/* Panel Number Badge */}
                    <PanelNumberBadge panelNumber={panel.order + 1} />

                    {/* Model Override Indicators */}
                    <PanelModelBadges
                        panel={panel}
                        episodeVideoModel={episodeVideoModel}
                        episodeImageModel={episodeImageModel}
                    />

                    {/* Regenerating overlay */}
                    {regeneratingPanel === panel.id && (
                        <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
                            <div className="flex flex-col items-center gap-2">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            </div>
                        </div>
                    )}

                    {isSummaryVisible && (
                        <ScriptSummaryOverlay
                            panel={panel}
                            onClose={onToggleSummary}
                        />
                    )}
                </>
            )}
        </div>
    );
}
