import { useState, useMemo, useEffect, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { Badge } from "@/components/ui/Badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Play, Pause, AlertCircle, Check, Loader2, Mic } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/Avatar";

import type { Panel, Character, Scene, VoiceConfig, BatchProgress, AudioDirectorPlan, SpeechTrack } from "@/types/episode";
import { useToast } from "@/components/ui";
import { mergePlanWithPanelUpdates } from "@/lib/audio/panelPlanUtils";
import { MINIMAX_VOICES } from "@/lib/adapters/tts/minimaxVoices";
import { VoiceInfoBadges } from "./VoiceInfoBadges";
import { getPanelStartFrame } from "@/lib/panels/keyframes";
import { TrackItem } from "./TrackItem";
import { BatchGenerateDropdown } from "../toolbar/BatchGenerateDropdown";

interface DubbingScriptViewProps {
    isOpen: boolean;
    onClose: () => void;
    episodeId: string;
    audioDirectorPlan?: AudioDirectorPlan | null;
    narratorVoiceConfig?: VoiceConfig | null;
    panels: Panel[];
    characters: Character[];
    scenes?: Scene[];
    onUpdatePlan: (newPlan: AudioDirectorPlan) => Promise<void>;
    onGenerateTrack?: (track: SpeechTrack) => Promise<void>;
    onViewImage: (url: string) => void;
    onBatchGenerate?: (mode: 'fill' | 'force') => void;
    isBatchOperating?: boolean;
    batchProgress?: BatchProgress;

}


// Helper to resolve panel status/image
const resolvePanelImage = (p: Panel) => {
    // START FRAME LOGIC UNIFIED
    const imgUrl = getPanelStartFrame(p);
    const isGen = p.status === 'GENERATING' || p.status === 'PENDING';
    return { imgUrl, isGen };
};

export function DubbingScriptView({
    isOpen,
    onClose,
    episodeId,
    audioDirectorPlan,
    narratorVoiceConfig,
    panels,
    characters,
    scenes = [],
    onUpdatePlan,
    onGenerateTrack,
    onViewImage,
    onBatchGenerate,
    isBatchOperating,
    batchProgress,

}: DubbingScriptViewProps) {
    const toast = useToast();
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
        return mergePlanWithPanelUpdates(audioDirectorPlan, panels);
    }, [audioDirectorPlan, panels]);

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
            const errorMessage = error instanceof Error ? error.message : "未知错误";
            toast.error(`生成失败: ${errorMessage}`);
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


    return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="!w-[900px] !max-w-[1200px] min-w-[500px] flex flex-col p-0 gap-0 overflow-hidden" side="right">
                <SheetHeader className="px-6 py-4 border-b shrink-0 bg-background z-10">
                    <div className="flex justify-between items-center">
                        <div>
                            <div className="flex items-center gap-2">
                                <SheetTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                                    <Mic className="h-5 w-5 text-emerald-500" />
                                    配音导演 & 剧本
                                </SheetTitle>
                                <SheetDescription>
                                    管理配音、音效和背景音乐。
                                </SheetDescription>
                                {narratorVoiceConfig && (
                                    <div className="flex items-center gap-2 ml-4 px-3 py-1 bg-muted/50 rounded-full border">
                                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">当前旁白:</span>
                                        <VoiceInfoBadges voiceConfig={narratorVoiceConfig} />
                                    </div>
                                )}
                                {isBatchOperating && batchProgress?.type === "配音" && (
                                    <div className="hidden sm:flex items-center text-[11px] text-primary bg-primary/10 px-2 py-1 rounded-full whitespace-nowrap">
                                        批量生成 {batchProgress.current}/{batchProgress.total}
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex items-center gap-2">


                            {onBatchGenerate && (
                                <BatchGenerateDropdown
                                    type="audio"
                                    icon={Mic}
                                    label="批量生成配音"
                                    fillLabel="生成缺失配音"
                                    forceLabel="重新生成全部配音"
                                    disabled={!!isBatchOperating}
                                    reason={isBatchOperating ? "正在进行批量操作" : undefined}
                                    isLoading={!!(isBatchOperating && batchProgress?.type === "配音")}
                                    onGenerate={(_, mode) => onBatchGenerate(mode)}
                                    className="h-8 w-8"
                                />
                            )}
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
                                            return (
                                                <TrackItem
                                                    key={track.id}
                                                    track={track}
                                                    panels={panels}
                                                    characters={characters}
                                                    narratorVoiceConfig={narratorVoiceConfig}
                                                    isNarration={isNarration}
                                                    playingUrl={playingUrl}
                                                    onPlay={handlePlay}
                                                    onViewImage={onViewImage}
                                                    onGenerateTrack={onGenerateTrack}
                                                    isTrackGenerating={isTrackGenerating}
                                                    editingTrackId={editingTrackId}
                                                    setEditingTrackId={setEditingTrackId}
                                                    editText={editText}
                                                    onEditTextChange={setEditText}
                                                    onSaveText={handleSaveText}
                                                />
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
                                {onBatchGenerate && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="mt-4"
                                        onClick={() => onBatchGenerate('fill')}
                                        disabled={!!isBatchOperating}
                                    >
                                        <Mic className="h-4 w-4 mr-2" />
                                        一键生成未生成的配音
                                    </Button>
                                )}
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
