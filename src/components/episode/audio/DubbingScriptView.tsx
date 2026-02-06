import { useState, useMemo, useEffect, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Badge } from "@/components/ui/Badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Play, Pause, AlertCircle, Check, Loader2, Mic, Volume2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

import type { Panel } from "@/types/episode";
import type { AudioDirectorPlan, SpeechTrack } from "@/types/audioDirectorPlan";

interface DubbingScriptViewProps {
    isOpen: boolean;
    onClose: () => void;
    episodeId: string;
    audioDirectorPlan?: AudioDirectorPlan | null;
    panels: Panel[];
    onUpdatePlan: (newPlan: AudioDirectorPlan) => Promise<void>;
}

export function DubbingScriptView({
    isOpen,
    onClose,
    episodeId,
    audioDirectorPlan,
    panels,
    onUpdatePlan
}: DubbingScriptViewProps) {
    const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
    const [editText, setEditText] = useState("");
    const [playingUrl, setPlayingUrl] = useState<string | null>(null);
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

    const tracks = useMemo(() => {
        return audioDirectorPlan?.speechTracks || [];
    }, [audioDirectorPlan]);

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

    return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="w-[500px] sm:w-[600px] flex flex-col p-0">
                <SheetHeader className="px-6 py-4 border-b">
                    <SheetTitle>配音脚本 (Dubbing Script)</SheetTitle>
                    <SheetDescription>
                        查看和编辑全集旁白与对白。
                    </SheetDescription>
                </SheetHeader>

                <ScrollArea className="flex-1">
                    <div className="flex flex-col gap-6 p-6">
                        {groupedTracks.map(([sceneId, sceneTracks]) => {
                            return (
                                <div key={sceneId} className="flex flex-col gap-3">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="text-muted-foreground">
                                            {sceneId === "unknown" ? "未知场景" : `场景 (Scene ID: ${sceneId.slice(-4)})`}
                                        </Badge>
                                        <Separator className="flex-1" />
                                    </div>

                                    <div className="flex flex-col gap-3">
                                        {sceneTracks.map(track => (
                                            <div key={track.id} className="group relative flex gap-3 p-3 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                                {/* Left: Metadata */}
                                                <div className="flex flex-col gap-1 w-24 shrink-0 text-xs text-muted-foreground">
                                                    <span className="font-medium text-foreground truncate" title={track.speakerName}>
                                                        {track.speakerName}
                                                    </span>
                                                    <span>{track.type === 'narration' ? '旁白' : '对白'}</span>
                                                    {track.emotion && (
                                                        <Badge variant="secondary" className="px-1 py-0 text-[10px] w-fit">
                                                            {track.emotion}
                                                        </Badge>
                                                    )}
                                                </div>

                                                {/* Center: Text */}
                                                <div className="flex-1 min-w-0">
                                                    {editingTrackId === track.id ? (
                                                        <div className="flex flex-col gap-2">
                                                            <Textarea
                                                                value={editText}
                                                                onChange={(e) => setEditText(e.target.value)}
                                                                className="min-h-[80px] text-sm"
                                                            />
                                                            <div className="flex justify-end gap-2">
                                                                <Button size="sm" variant="ghost" onClick={() => setEditingTrackId(null)}>取消</Button>
                                                                <Button size="sm" onClick={() => handleSaveText(track.id)}>保存</Button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <p
                                                            className="text-sm whitespace-pre-wrap cursor-pointer hover:bg-muted/50 p-1 rounded"
                                                            onClick={() => {
                                                                setEditText(track.text);
                                                                setEditingTrackId(track.id);
                                                            }}
                                                        >
                                                            {track.text}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* Right: Actions */}
                                                <div className="flex flex-col gap-1 shrink-0">
                                                    {track.audioUrl ? (
                                                        <Button
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-6 w-6"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (track.audioUrl) handlePlay(track.audioUrl);
                                                            }}
                                                        >
                                                            {playingUrl === track.audioUrl ? (
                                                                <Pause className="h-3 w-3" />
                                                            ) : (
                                                                <Play className="h-3 w-3" />
                                                            )}
                                                        </Button>
                                                    ) : (
                                                        <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground" disabled>
                                                            <Volume2 className="h-3 w-3 opacity-20" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}

                        {groupedTracks.length === 0 && (
                            <div className="text-center text-muted-foreground py-10">
                                暂无旁白/配音轨道。请重新生成故事板或手动添加。
                            </div>
                        )}
                    </div>
                </ScrollArea>

                <SheetFooter className="p-4 border-t bg-muted/20">
                    <Button variant="outline" onClick={onClose}>关闭</Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
