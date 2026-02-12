import { useState, useMemo } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Play, Pause, Loader2, Mic } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { VoiceInfoBadges } from "./VoiceInfoBadges";
import { getPanelStartFrame } from "@/lib/panels/keyframes";
import type { Panel, Character, VoiceConfig, SpeechTrack } from "@/types/episode";

interface TrackItemProps {
    track: SpeechTrack;
    panels: Panel[];
    characters: Character[];
    narratorVoiceConfig?: VoiceConfig | null;
    isNarration: boolean;
    playingUrl: string | null;
    onPlay: (url: string) => void;
    onViewImage: (url: string) => void;
    onGenerateTrack?: (track: SpeechTrack) => Promise<void>;
    isTrackGenerating: (id: string) => boolean;
    editingTrackId: string | null;
    setEditingTrackId: (id: string | null) => void;
    editText: string;
    onEditTextChange: (text: string) => void;
    onSaveText: (trackId: string) => Promise<void>;
}

export function TrackItem({
    track,
    panels,
    characters,
    narratorVoiceConfig,
    isNarration,
    playingUrl,
    onPlay,
    onViewImage,
    onGenerateTrack,
    isTrackGenerating,
    editingTrackId,
    setEditingTrackId,
    editText,
    onEditTextChange,
    onSaveText
}: TrackItemProps) {

    // Helper to resolve panel status/image
    const resolvePanelImage = (p: Panel) => {
        const imgUrl = getPanelStartFrame(p);
        const isGen = p.status === 'GENERATING' || p.status === 'PENDING';
        return { imgUrl, isGen };
    };

    const getCharacterAvatar = (characterId?: string) => {
        if (!characterId) return null;
        const character = characters.find(c => c.id === characterId);
        if (!character) return null;

        if (character.seriesCharacter?.thumbnailUrl) return character.seriesCharacter.thumbnailUrl;
        if (character.seriesCharacter?.imageUrl) return character.seriesCharacter.imageUrl;

        if (character.forms && character.forms.length > 0) {
            const form = character.forms[0];
            return form.faceSheetImageUrl || form.threeViewImageUrl || null;
        }

        return null;
    };

    const getSpeakerDisplay = (track: SpeechTrack) => {
        if (track.type === "narration") return "旁白";

        if (track.characterId) {
            const char = characters.find(c => c.id === track.characterId);
            if (char?.name) return char.name;
        }

        if (track.speakerName && track.speakerName !== "角色") {
            return track.speakerName;
        }

        return track.speakerName || "角色";
    };

    const avatarUrl = !isNarration && track.characterId ? getCharacterAvatar(track.characterId) : null;

    let effectiveConfig = track.voiceConfig;
    // If no specific config on track (not generated yet), preview with global narrator config
    if (isNarration && !effectiveConfig && narratorVoiceConfig) {
        effectiveConfig = narratorVoiceConfig;
    }

    const trackPanels = useMemo(() => {
        const startIndex = panels.findIndex(p => p.id === track.startPanelId);
        if (startIndex === -1) return [];

        let endIndex = startIndex;
        if (track.endPanelId) {
            const foundEnd = panels.findIndex(p => p.id === track.endPanelId);
            if (foundEnd !== -1 && foundEnd >= startIndex) {
                endIndex = foundEnd;
            }
        }
        return panels.slice(startIndex, endIndex + 1);
    }, [panels, track.startPanelId, track.endPanelId]);

    const speakerDisplay = getSpeakerDisplay(track);
    const initials = speakerDisplay.slice(0, 2).toUpperCase();

    const isEditing = editingTrackId === track.id;

    return (
        <div className="group flex gap-4 w-full">
            {/* Avatar Column */}
            <div className="w-10 shrink-0 pt-1">
                {!isNarration ? (
                    <Avatar className="w-10 h-10 border">
                        <AvatarImage src={avatarUrl || undefined} />
                        <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                ) : (
                    <div
                        className="w-10 h-10 rounded-full bg-muted flex flex-col items-center justify-center border gap-0.5"
                        title="Narration"
                    >
                        <span className="text-[10px] text-muted-foreground font-medium scale-90">旁白</span>
                        <Mic className="w-3 h-3 text-muted-foreground/50" />
                    </div>
                )}
            </div>

            {/* Panel Images Column */}
            <div className="shrink-0 pt-1 flex flex-col gap-2">
                {trackPanels.map((p) => {
                    const { imgUrl, isGen } = resolvePanelImage(p);
                    return (
                        <div key={p.id}>
                            {imgUrl ? (
                                <div
                                    className="relative w-16 h-16 rounded-md overflow-hidden border bg-muted cursor-zoom-in hover:ring-2 ring-primary/50 transition-all"
                                    onClick={() => onViewImage(imgUrl)}
                                >
                                    {/* Use simple img for now as requested to fix lint, but original file used img so I'll stick to it unless next/image is easy. 
                                        The warning said 'Using <img> could result in slower LCP'. I will continue using img for now to match original exactly and just fix the hook. 
                                        Actually I can use next/image if I know dimensions or use layout fill. 
                                        But let's stick to <img> to minimize changes, the lint warning is not an error.
                                    */}
                                    <img
                                        src={imgUrl}
                                        alt={`Panel ${p.order + 1}`}
                                        className="w-full h-full object-cover"
                                    />
                                    {/* Panel number and duration overlay */}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none">
                                        <div className="absolute bottom-0 left-0 right-0 px-1.5 py-0.5 flex items-end justify-between text-[9px] text-white font-medium">
                                            <span className="drop-shadow-md">#{p.order + 1}</span>
                                            {(p.videoDuration || p.targetVideoDuration) && (
                                                <span className="drop-shadow-md">
                                                    {(p.videoDuration || p.targetVideoDuration)!.toFixed(1)}s
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="w-16 h-16 rounded-md border bg-muted/50 flex flex-col items-center justify-center text-[10px] text-muted-foreground/50 gap-1">
                                    {isGen ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin opacity-50" />
                                            <span className="scale-75">Gen...</span>
                                        </>
                                    ) : (
                                        <span>{p.order + 1}</span>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Content Column */}
            <div className="flex-1 min-w-0 flex flex-col gap-1.5 w-full">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className={cn("text-sm font-semibold flex items-center", isNarration ? "text-muted-foreground" : "text-foreground")}>
                            {speakerDisplay}
                        </span>
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground/60">
                            {track.text.length}字
                        </Badge>
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground/60">
                            ~{(track.text.length / 3.5).toFixed(1)}s
                        </Badge>

                        {track.audioUrl ? (
                            <Button
                                size="sm"
                                variant="ghost"
                                className={cn("h-5 px-1.5 text-xs gap-1 ml-1", playingUrl === track.audioUrl ? "text-primary bg-primary/10" : "text-muted-foreground")}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (track.audioUrl) onPlay(track.audioUrl);
                                }}
                            >
                                {playingUrl === track.audioUrl ? (
                                    <Pause className="h-3 w-3" />
                                ) : (
                                    <Play className="h-3 w-3" />
                                )}
                                <span className="sr-only">Play</span>
                            </Button>
                        ) : (
                            <div className="flex items-center gap-1 ml-1">
                                {onGenerateTrack && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-5 text-[10px] gap-1 px-1.5 text-muted-foreground hover:text-primary"
                                        disabled={isTrackGenerating(track.id)}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onGenerateTrack(track);
                                        }}
                                    >
                                        {isTrackGenerating(track.id) ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                            <Mic className="h-3 w-3" />
                                        )}
                                    </Button>
                                )}
                            </div>
                        )}
                        {isNarration && effectiveConfig && (
                            <VoiceInfoBadges voiceConfig={effectiveConfig} className="ml-1 scale-90" />
                        )}
                    </div>
                    {track.emotion && (
                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground">
                            {track.emotion}
                        </Badge>
                    )}
                </div>

                {isEditing ? (
                    <div className="flex flex-col gap-2 mt-1 w-full">
                        <Textarea
                            value={editText}
                            onChange={(e) => onEditTextChange(e.target.value)}
                            className="min-h-[120px] text-sm leading-relaxed w-full !max-w-none"
                            autoFocus
                        />
                        <div className="flex justify-end gap-2">
                            <Button size="sm" variant="ghost" onClick={() => setEditingTrackId(null)}>取消</Button>
                            <Button size="sm" onClick={() => onSaveText(track.id)}>保存</Button>
                        </div>
                    </div>
                ) : (
                    <div
                        className={cn(
                            "relative p-3 rounded-lg text-sm leading-relaxed whitespace-pre-wrap cursor-text group-hover:ring-1 ring-border transition-all w-full !max-w-none",
                            isNarration ? "bg-muted/30 italic text-muted-foreground" : "bg-accent/50 text-foreground"
                        )}
                        onClick={() => {
                            onEditTextChange(track.text);
                            setEditingTrackId(track.id);
                        }}
                    >
                        {track.text}
                        <div className="opacity-0 group-hover:opacity-100 absolute bottom-1 right-2 text-[10px] text-muted-foreground pointer-events-none">
                            点击编辑
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
