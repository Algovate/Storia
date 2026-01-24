
import { Image as ImageIcon, Music, Mic } from "lucide-react";
import { DraggableKeyframeMarker } from "./DraggableKeyframeMarker";
import { DraggableSfxMarker } from "./DraggableSfxMarker";
import { DraggableTrackBlock } from "./DraggableTrackBlock";
import { SpeechTrack, SoundEffectTrigger } from "@/types/episode";
import { PanelKeyframe } from "@/types/keyframes";

interface TimelineTracksProps {
    keyframes: PanelKeyframe[];
    sfxTriggers: SoundEffectTrigger[];
    tracks: SpeechTrack[];
    readOnly?: boolean;
    onUpdateKeyframe: (id: string, time: number) => void;
    onUpdateSfx: (index: number, time: number) => void;
    onUpdateTrack: (id: string, time: number) => void;
    onOpenImageLightbox?: (url: string, title: string) => void;
}

export function TimelineTracks({
    keyframes,
    sfxTriggers,
    tracks,
    readOnly,
    onUpdateKeyframe,
    onUpdateSfx,
    onUpdateTrack,
    onOpenImageLightbox
}: TimelineTracksProps) {
    return (
        <div className="p-2 space-y-3 z-10 relative">
            {/* Keyframes Track */}
            <div className="h-14 relative bg-slate-900/30 rounded border border-slate-800/50">
                <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" /> 关键帧
                </span>
                {keyframes.map((frame) => (
                    <DraggableKeyframeMarker
                        key={frame.id}
                        frame={frame}
                        onUpdateStartTime={onUpdateKeyframe}
                        onOpenImageLightbox={onOpenImageLightbox}
                        readOnly={readOnly}
                    />
                ))}
            </div>

            {/* SFX Track */}
            <div className="h-10 relative bg-slate-900/30 rounded border border-slate-800/50">
                <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Music className="w-3 h-3" /> 音效
                </span>
                {sfxTriggers.map((sfx, index) => (
                    <DraggableSfxMarker
                        key={index}
                        index={index}
                        sfx={sfx}
                        onUpdateStartTime={onUpdateSfx}
                        readOnly={readOnly}
                    />
                ))}
            </div>

            {/* Narration Track Row */}
            <div className="h-10 relative bg-slate-900/30 rounded border border-slate-800/50">
                <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Mic className="w-3 h-3" /> 旁白
                </span>
                {tracks.filter(t => t.type === 'narration').map(track => (
                    <DraggableTrackBlock
                        key={track.id}
                        track={track}
                        onUpdateStartTime={onUpdateTrack}
                        readOnly={readOnly}
                    />
                ))}
            </div>

            {/* Dialogue Track Row */}
            <div className="min-h-[50px] relative bg-slate-900/30 rounded border border-slate-800/50">
                <span className="absolute left-2 top-1.5 text-[9px] text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Mic className="w-3 h-3" /> 对话
                </span>
                {tracks.filter(t => t.type === 'dialogue').map((track, i) => (
                    <DraggableTrackBlock
                        key={track.id}
                        track={track}
                        topOffset={14 + i * 28}
                        onUpdateStartTime={onUpdateTrack}
                        readOnly={readOnly}
                    />
                ))}
            </div>
        </div>
    );
}
