import { useState, useMemo, useEffect, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Badge } from "@/components/ui/Badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Play, Pause, AlertCircle, Check, Loader2, Mic, Volume2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";

import type { Panel, Character, Scene } from "@/types/episode";
import type { AudioDirectorPlan, SpeechTrack } from "@/types/audioDirectorPlan";

interface DubbingScriptViewProps {
    isOpen: boolean;
    onClose: () => void;
    episodeId: string;
    audioDirectorPlan?: AudioDirectorPlan | null;
    panels: Panel[];
    characters: Character[];
    scenes?: Scene[];
    onUpdatePlan: (newPlan: AudioDirectorPlan) => Promise<void>;
    onGenerateTrack?: (track: SpeechTrack) => Promise<void>;
    onViewImage: (url: string) => void;
}


// Helper to resolve panel status/image
const resolvePanelImage = (p: Panel) => {
    let imgUrl = p.imageUrl;
    const isGen = p.status === 'GENERATING' || p.status === 'PENDING';

    if (!imgUrl && p.keyframes) {
        const kfs = Array.isArray(p.keyframes)
            ? p.keyframes
            : (typeof p.keyframes === 'string' ? JSON.parse(p.keyframes) : []);
        if (kfs.length > 0 && kfs[0].imageUrl) {
            imgUrl = kfs[0].imageUrl;
        }
    }
    if (!imgUrl && p.shotTimelineGridImageUrl) {
        imgUrl = p.shotTimelineGridImageUrl;
    }
    return { imgUrl, isGen };
};

export function DubbingScriptView({
    isOpen,
    onClose,
    episodeId,
    audioDirectorPlan,
    panels,
    characters,
    scenes = [],
    onUpdatePlan,
    onGenerateTrack,
    onViewImage
}: DubbingScriptViewProps) {
    const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
    const [editText, setEditText] = useState("");
    const [playingUrl, setPlayingUrl] = useState<string | null>(null);
    const [generatingTrackIds, setGeneratingTrackIds] = useState<Set<string>>(new Set());
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
            }
        };
    }, []);

    const handlePlay = (url: string) => {
        if (playingUrl === url) {
            audioRef.current?.pause();
            setPlayingUrl(null);
        } else {
            if (audioRef.current) {
                audioRef.current.pause();
            }
            const audio = new Audio(url);
            audio.onended = () => setPlayingUrl(null);
            audio.play().catch(e => console.error("Playback failed", e));
            audioRef.current = audio;
            setPlayingUrl(url);
        }
    };

    // Helper to find panel image (kept for reference if needed elsewhere, or remove if unused)
    // const getTrackPanelImage = (panelId: string) => {
    //     const panel = panels.find(p => p.id === panelId);
    //     return panel?.imageUrl || null;
    // };

    // Merge audio data from panels into tracks
    const tracks = useMemo(() => {
        const rawTracks = audioDirectorPlan?.speechTracks || [];

        return rawTracks.map(track => {
            // Find the panel this track belongs to
            const panel = panels.find(p => p.id === track.startPanelId);

            if (panel && panel.soundDesignSpec) {
                // Try to find updated track info in the panel's spec
                // Note: handling both object and string spec for safety
                let spec = panel.soundDesignSpec;
                if (typeof spec === 'string') {
                    try { spec = JSON.parse(spec); } catch { /* ignore */ }
                }

                if (spec && spec.speechTracks) {
                    const updatedTrack = spec.speechTracks.find((t: SpeechTrack) => t.id === track.id);
                    if (updatedTrack) {
                        const newStatus = (updatedTrack.audioUrl ? 'success' : (updatedTrack.status || track.status)) as SpeechTrack['status'];
                        return {
                            ...track,
                            audioUrl: updatedTrack.audioUrl || track.audioUrl,
                            duration: updatedTrack.duration || track.duration,
                            status: newStatus
                        };
                    }
                }
            }
            return track;
        });
    }, [audioDirectorPlan, panels]);

    // DEBUG: Log for verification
    useEffect(() => {
        if (tracks.some(t => t.audioUrl)) {
            console.log("DubbingScriptView: Found tracks with audioUrl", tracks.filter(t => t.audioUrl));
        }
    }, [tracks]);

    // Group tracks by Scene
    const groupedTracks = useMemo(() => {
        const groups = new Map<string, SpeechTrack[]>();

        // Build panel map
        const panelSceneMap = new Map<string, string>();
        panels.forEach(p => {
            if (p.sceneId) panelSceneMap.set(p.id, p.sceneId);
        });

        tracks.forEach(track => {
            const sceneId = panelSceneMap.get(track.startPanelId) || "unknown";
            const existing = groups.get(sceneId) || [];
            existing.push(track);
            groups.set(sceneId, existing);
        });

        const sortedGroups = Array.from(groups.entries()).sort((a, b) => {
            const panelA = panels.find(p => p.id === a[1][0].startPanelId);
            const panelB = panels.find(p => p.id === b[1][0].startPanelId);
            return (panelA?.order || 0) - (panelB?.order || 0);
        });

        return sortedGroups;
    }, [tracks, panels]);

    const handleSaveText = async (trackId: string) => {
        if (!audioDirectorPlan) return;

        const newTracks = tracks.map(t =>
            t.id === trackId ? { ...t, text: editText } : t
        );

        const newPlan = {
            ...audioDirectorPlan,
            speechTracks: newTracks
        };

        await onUpdatePlan(newPlan);
        setEditingTrackId(null);
    };


    const handleGenerateClick = async (track: SpeechTrack) => {
        if (!onGenerateTrack) return;
        setGeneratingTrackIds(prev => new Set(prev.add(track.id)));
        try {
            await onGenerateTrack(track);
        } catch (error) {
            console.error("Failed to generate track audio:", error);
            // Optionally show an error message
        } finally {
            setGeneratingTrackIds(prev => {
                const newSet = new Set(prev);
                newSet.delete(track.id);
                return newSet;
            });
        }
    };

    const isTrackGenerating = (trackId: string) => generatingTrackIds.has(trackId);

    const getCharacterAvatar = (characterId?: string) => {
        if (!characterId) return null;
        const character = characters.find(c => c.id === characterId);
        if (!character) return null;

        // Prefer thumbnail, then full image, then nothing
        // 1. Check SeriesCharacter (if linked)
        if (character.seriesCharacter?.thumbnailUrl) return character.seriesCharacter.thumbnailUrl;
        if (character.seriesCharacter?.imageUrl) return character.seriesCharacter.imageUrl;

        // 2. Check Forms (use first form's three-view or face-sheet)
        if (character.forms && character.forms.length > 0) {
            const form = character.forms[0];
            return form.faceSheetImageUrl || form.threeViewImageUrl || form.itemDesignImageUrl || null;
        }

        return null;
    };

    const getCharacterName = (speakerName: string, characterId?: string) => {
        if (characterId) {
            const char = characters.find(c => c.id === characterId);
            if (char) return char.name;
        }
        return speakerName;
    }


    return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="!w-[900px] !max-w-[1200px] min-w-[500px] flex flex-col p-0 gap-0 overflow-hidden" side="right">
                <SheetHeader className="px-6 py-4 border-b shrink-0 bg-background z-10">
                    <div className="flex justify-between items-center">
                        <div>
                            <SheetTitle>配音脚本 (Dubbing Script)</SheetTitle>
                            <SheetDescription>
                                全集旁白与对白管理
                            </SheetDescription>
                        </div>
                    </div>
                </SheetHeader>

                <ScrollArea className="flex-1">
                    <div className="flex flex-col pb-20">
                        {groupedTracks.map(([sceneId, sceneTracks]) => {
                            // Find scene info
                            const scene = scenes.find(s => s.id === sceneId);
                            const sceneLabel = sceneId === "unknown"
                                ? "未知场景"
                                : scene?.name || `场景 ${scene?.order ? scene.order + 1 : sceneId.slice(-4)}`;

                            return (
                                <div key={sceneId} className="flex flex-col">
                                    <div className="sticky top-0 z-10 bg-muted/80 backdrop-blur-sm px-6 py-2 border-y text-xs font-medium text-muted-foreground flex items-center gap-2">
                                        <div className="w-1 h-3 bg-primary rounded-full" />
                                        {sceneLabel}
                                    </div>

                                    <div className="flex flex-col px-6 py-4 gap-4">
                                        {sceneTracks.map(track => {
                                            const isNarration = track.type === 'narration';
                                            const avatarUrl = !isNarration && track.characterId ? getCharacterAvatar(track.characterId) : null;


                                            // Determine panels for this track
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

                                            const speakerDisplay = isNarration ? "旁白" : getCharacterName(track.speakerName, track.characterId);
                                            const initials = speakerDisplay.slice(0, 2).toUpperCase();

                                            const existingAudioUrl = track.audioUrl;
                                            const isPlaying = playingUrl === existingAudioUrl;

                                            return (
                                                <div key={track.id} className="group flex gap-4 w-full">
                                                    {/* Avatar Column */}
                                                    <div className="w-10 shrink-0 pt-1">
                                                        {!isNarration ? (
                                                            <Avatar className="w-10 h-10 border">
                                                                <AvatarImage src={avatarUrl || undefined} />
                                                                <AvatarFallback>{initials}</AvatarFallback>
                                                            </Avatar>
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center border">
                                                                <span className="text-[10px] text-muted-foreground font-medium">旁白</span>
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
                                                                            <img
                                                                                src={imgUrl}
                                                                                alt={`Panel ${p.order + 1}`}
                                                                                className="w-full h-full object-cover"
                                                                            />
                                                                            {/* Panel number and duration overlay - always visible */}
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
                                                                <span className={cn("text-sm font-semibold", isNarration ? "text-muted-foreground" : "text-foreground")}>
                                                                    {speakerDisplay}
                                                                </span>
                                                                {/* Character count badge */}
                                                                <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground/60">
                                                                    {track.text.length}字
                                                                </Badge>
                                                                {/* Estimated audio duration */}
                                                                <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground/60">
                                                                    ~{(track.text.length / 3.5).toFixed(1)}s
                                                                </Badge>
                                                            </div>
                                                            {track.emotion && (
                                                                <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground">
                                                                    {track.emotion}
                                                                </Badge>
                                                            )}
                                                        </div>

                                                        {editingTrackId === track.id ? (
                                                            <div className="flex flex-col gap-2 mt-1 w-full">
                                                                <Textarea
                                                                    value={editText}
                                                                    onChange={(e) => setEditText(e.target.value)}
                                                                    className="min-h-[120px] text-sm leading-relaxed w-full !max-w-none"
                                                                    autoFocus
                                                                />
                                                                <div className="flex justify-end gap-2">
                                                                    <Button size="sm" variant="ghost" onClick={() => setEditingTrackId(null)}>取消</Button>
                                                                    <Button size="sm" onClick={() => handleSaveText(track.id)}>保存</Button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div
                                                                className={cn(
                                                                    "relative p-3 rounded-lg text-sm leading-relaxed whitespace-pre-wrap cursor-text group-hover:ring-1 ring-border transition-all w-full !max-w-none",
                                                                    isNarration ? "bg-muted/30 italic text-muted-foreground" : "bg-accent/50 text-foreground"
                                                                )}
                                                                onClick={() => {
                                                                    setEditText(track.text);
                                                                    setEditingTrackId(track.id);
                                                                }}
                                                            >
                                                                {track.text}
                                                                <div className="opacity-0 group-hover:opacity-100 absolute bottom-1 right-2 text-[10px] text-muted-foreground pointer-events-none">
                                                                    点击编辑
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Audio Actions Row */}
                                                        <div className="flex items-center gap-2 mt-0.5 min-h-[24px]">
                                                            {track.audioUrl ? (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className={cn("h-6 px-2 text-xs gap-1.5", playingUrl === track.audioUrl ? "text-primary bg-primary/10" : "text-muted-foreground")}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (track.audioUrl) handlePlay(track.audioUrl);
                                                                    }}
                                                                >
                                                                    {playingUrl === track.audioUrl ? (
                                                                        <>
                                                                            <Pause className="h-3 w-3" />
                                                                            <span className="w-8 tabular-nums">Playing</span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Play className="h-3 w-3" />
                                                                            <span>试听</span>
                                                                        </>
                                                                    )}
                                                                </Button>
                                                            ) : (
                                                                <div className="flex items-center gap-2">
                                                                    {onGenerateTrack && (
                                                                        <Button
                                                                            variant="outline"
                                                                            size="sm"
                                                                            className="h-6 text-[10px] gap-1 px-2 border-dashed"
                                                                            disabled={isTrackGenerating(track.id)}
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleGenerateClick(track);
                                                                            }}
                                                                        >
                                                                            {isTrackGenerating(track.id) ? (
                                                                                <>
                                                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                                                    Generating...
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <Mic className="h-3 w-3" />
                                                                                    生成配音
                                                                                </>
                                                                            )}
                                                                        </Button>
                                                                    )}
                                                                    {!existingAudioUrl && !isTrackGenerating(track.id) && (
                                                                        <div className="flex items-center gap-1.5 h-6 px-1 text-[10px] text-muted-foreground/50 select-none">
                                                                            <Volume2 className="h-3 w-3" />
                                                                            <span>未生成</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    <Separator />
                                </div>
                            );
                        })}

                        {groupedTracks.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
                                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                                    <Mic className="h-8 w-8 text-muted-foreground/50" />
                                </div>
                                <h3 className="text-lg font-medium text-muted-foreground">暂无脚本</h3>
                                <p className="text-sm text-muted-foreground/70 mt-2 max-w-xs">
                                    请在故事板中生成分镜，或在“导演检查”中生成配音轨道。
                                </p>
                            </div>
                        )}
                    </div>
                </ScrollArea>

                <SheetFooter className="p-4 border-t bg-background shrink-0 z-10">
                    <div className="w-full flex justify-end">
                        <Button variant="outline" onClick={onClose}>关闭</Button>
                    </div>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}

