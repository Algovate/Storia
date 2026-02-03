import { Badge } from "@/components/ui";
import { Camera, Heart, MessageCircle, Music } from "lucide-react";
import { PANEL_UI, CAMERA_TYPES, EMOTIONS } from "@/lib/config/constants";
import { AudioGuard } from "@/components/common/AudioGuard";
import type { Panel, SoundDesignSpec } from "@/types/episode";
import { BGM_LIBRARY } from "@/lib/audio/bgm/library";

interface PanelViewModeProps {
    panel: Panel;
}

export function PanelViewMode({ panel }: PanelViewModeProps) {
    const cameraLabel = CAMERA_TYPES.find((c) => c.value === panel.cameraType)?.label;
    const emotionData = EMOTIONS.find((e) => e.value === panel.emotion);

    return (
        <div className="space-y-2">
            {/* Action description - direct text, 2 line clamp */}
            <p className="text-sm text-foreground/90 line-clamp-2 leading-relaxed">
                {panel.action || <span className="text-muted-foreground italic">{PANEL_UI.NO_ACTION_DESCRIPTION}</span>}
            </p>

            {/* Inline attribute badges */}
            <div className="flex flex-wrap items-center gap-1.5">
                {cameraLabel ? (
                    <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                        <Camera className="h-3 w-3" />
                        {cameraLabel}
                    </Badge>
                ) : (
                    <Badge variant="outline" className="text-xs h-5 px-1.5 font-normal text-muted-foreground">
                        <Camera className="h-3 w-3 mr-1" />
                        {PANEL_UI.NOT_SET}
                    </Badge>
                )}
                {emotionData ? (
                    <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                        <span>{emotionData.emoji}</span>
                        {emotionData.label}
                    </Badge>
                ) : (
                    <Badge variant="outline" className="text-xs h-5 px-1.5 font-normal text-muted-foreground">
                        <Heart className="h-3 w-3 mr-1" />
                        {PANEL_UI.NOT_SET}
                    </Badge>
                )}
                {panel.dialogue && (
                    <Badge variant="secondary" className="text-xs h-5 px-1.5 font-normal gap-1">
                        <MessageCircle className="h-3 w-3" />
                        {PANEL_UI.HAS_DIALOGUE}
                    </Badge>
                )}
            </div>

            {/* Audio Badge in View Mode - Only show when audio is enabled */}
            <AudioGuard>
                {(panel.soundDesignSpec) && (
                    <div className="mt-2 pt-2 border-t border-border/50 flex gap-1 items-center">
                        <Music className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground truncate max-w-[150px]">
                            {(() => {
                                try {
                                    const spec = (panel.soundDesignSpec || {}) as SoundDesignSpec;
                                    const parts = [];
                                    if (spec.bgm?.action === 'start') {
                                        const track = BGM_LIBRARY.find(t => t.id === spec.bgm?.trackId);
                                        if (track) parts.push(`♫ ${track.name}`);
                                    }
                                    if (spec.soundEffects?.length) {
                                        parts.push(`${spec.soundEffects.length} SFX`);
                                    }
                                    return parts.join(' • ') || "";
                                } catch { return ""; }
                            })()}
                        </span>
                    </div>
                )}
            </AudioGuard>
        </div>
    );
}
