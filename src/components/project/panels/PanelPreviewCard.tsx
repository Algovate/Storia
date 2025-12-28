"use client";

import { useState } from "react";
import Image from "next/image";
import { Button, Badge } from "@/components/ui";
import {
    Loader2, Music, Video, ChevronLeft, ChevronRight,
    LayoutGrid, Play, RotateCcw, XCircle, CheckSquare,
    ChevronDown, Sparkles, Volume2
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface PanelPreviewCardProps {
    // Panel data
    panel: Panel | undefined;
    panelIndex: number;
    totalPanels: number;

    // State
    isGenerating: boolean;
    regeneratingPanel: string | null;
    isVideoPlaying: boolean;
    generatingAudioPanel: string | null;
    generatingVideoPanel: string | null;
    selectedGenerationModel: string;

    // Handlers
    onPrevPanel: () => void;
    onNextPanel: () => void;
    onSetVideoPlaying: (playing: boolean) => void;
    onSetGenerationModel: (model: string) => void;
    onGenerateAudio: () => void;
    onGenerateVideo: (model: string) => void;
    onPlayAudio: () => void;
}

export function PanelPreviewCard({
    panel,
    panelIndex,
    totalPanels,
    isGenerating,
    regeneratingPanel,
    isVideoPlaying,
    generatingAudioPanel,
    generatingVideoPanel,
    selectedGenerationModel,
    onPrevPanel,
    onNextPanel,
    onSetVideoPlaying,
    onSetGenerationModel,
    onGenerateAudio,
    onGenerateVideo,
    onPlayAudio,
}: PanelPreviewCardProps) {
    const [showModelSelector, setShowModelSelector] = useState(false);

    if (!panel) return null;

    return (
        <div className="relative w-full h-full flex items-center justify-center">
            {panel.imageUrl ? (
                <div className="relative h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-[90%] max-h-[90%] min-h-[200px]">
                    {/* Video Player Overlay */}
                    {isVideoPlaying && panel.videoUrl ? (
                        <div className="absolute inset-0 z-20 bg-black flex items-center justify-center rounded-lg overflow-hidden">
                            <video
                                src={panel.videoUrl}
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
                                src={panel.imageUrl}
                                alt={`Panel ${panelIndex + 1}`}
                                fill
                                className="object-contain"
                                sizes="(max-width: 768px) 100vw, 60vw"
                                priority
                            />
                            {/* Panel info overlay */}
                            <div className="absolute top-2 left-2 flex gap-2">
                                <Badge variant="secondary" className="backdrop-blur-md bg-background/50 border-white/20">
                                    #{panelIndex + 1}
                                </Badge>
                                {panel.audioUrl && (
                                    <Badge variant="secondary" className="backdrop-blur-md bg-purple-500/20 text-purple-200 border-purple-500/30 gap-1">
                                        <Music className="h-3 w-3" />
                                    </Badge>
                                )}
                                {panel.videoUrl && (
                                    <Badge variant="secondary" className="backdrop-blur-md bg-green-500/20 text-green-200 border-green-500/30 gap-1">
                                        <Video className="h-3 w-3" />
                                    </Badge>
                                )}
                            </div>

                            {/* Regenerating overlay */}
                            {regeneratingPanel === panel.id && (
                                <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
                                    <div className="flex flex-col items-center gap-2">
                                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            ) : (
                <div className="h-[400px] aspect-[3/4] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-3 bg-muted/20">
                    {regeneratingPanel === panel.id || isGenerating ? (
                        <>
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground animate-pulse">正在生成画面...</p>
                        </>
                    ) : (
                        <>
                            <LayoutGrid className="h-10 w-10 text-muted-foreground/30" />
                            <p className="text-sm text-muted-foreground">待生成</p>
                        </>
                    )}
                </div>
            )}

            {/* Navigation arrows */}
            {totalPanels > 1 && (
                <>
                    <button
                        onClick={onPrevPanel}
                        disabled={panelIndex === 0}
                        className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                    >
                        <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button
                        onClick={onNextPanel}
                        disabled={panelIndex === totalPanels - 1}
                        className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-background/10 backdrop-blur-md hover:bg-background/20 border border-white/10 text-foreground flex items-center justify-center disabled:opacity-0 transition-all hover:scale-105 active:scale-95 z-10"
                    >
                        <ChevronRight className="h-6 w-6" />
                    </button>
                </>
            )}

            {/* Floating Media Toolbar */}
            {panel.imageUrl && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 p-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/10 shadow-2xl z-20 animate-in slide-in-from-bottom-4 fade-in duration-300">
                    {/* Audio Control */}
                    {panel.audioUrl ? (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                onClick={onPlayAudio}
                                title="播放配音"
                            >
                                <Volume2 className="h-4 w-4 fill-current" />
                            </Button>
                            <div className="h-4 w-[1px] bg-white/20 mx-1" />
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                onClick={onGenerateAudio}
                                disabled={generatingAudioPanel === panel.id}
                                title="重新生成配音"
                            >
                                {generatingAudioPanel === panel.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <RotateCcw className="h-3.5 w-3.5" />
                                )}
                            </Button>
                        </div>
                    ) : (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-3 rounded-full text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal"
                            onClick={onGenerateAudio}
                            disabled={generatingAudioPanel === panel.id}
                            title="生成配音"
                        >
                            {generatingAudioPanel === panel.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Music className="h-3.5 w-3.5" />
                            )}
                            配音
                        </Button>
                    )}

                    <div className="h-4 w-[1px] bg-white/20" />

                    {/* Video Control */}
                    {panel.videoUrl ? (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white hover:bg-white/20 hover:text-white"
                                onClick={() => onSetVideoPlaying(true)}
                                title="播放视频"
                            >
                                <Play className="h-4 w-4 fill-current" />
                            </Button>
                            <div className="h-4 w-[1px] bg-white/20 mx-1" />

                            {/* Model Selector for Regenerate */}
                            <div className="relative">
                                <button
                                    className="flex items-center gap-1 text-[10px] text-white/70 hover:text-white px-2 py-1 hover:bg-white/10 rounded transition-colors"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowModelSelector(!showModelSelector);
                                    }}
                                    disabled={generatingVideoPanel === panel.id}
                                >
                                    <span>{selectedGenerationModel === 'volcengine-seedance-pro' ? 'AI' : '动效'}</span>
                                    <ChevronDown className="h-3 w-3" />
                                </button>

                                {/* Explicit Dropdown Menu */}
                                {showModelSelector && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setShowModelSelector(false)}
                                        />
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-popover rounded-md shadow-lg border border-border overflow-hidden py-1 z-50">
                                            <button
                                                className={cn(
                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                    selectedGenerationModel === 'local-ffmpeg' && "bg-muted/50 font-medium"
                                                )}
                                                onClick={() => {
                                                    onSetGenerationModel('local-ffmpeg');
                                                    setShowModelSelector(false);
                                                }}
                                            >
                                                <Video className="h-3 w-3 text-blue-500" />
                                                <span>基础动效</span>
                                                {selectedGenerationModel === 'local-ffmpeg' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                            </button>
                                            <button
                                                className={cn(
                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                    selectedGenerationModel === 'volcengine-seedance-pro' && "bg-muted/50 font-medium"
                                                )}
                                                onClick={() => {
                                                    onSetGenerationModel('volcengine-seedance-pro');
                                                    setShowModelSelector(false);
                                                }}
                                            >
                                                <Sparkles className="h-3 w-3 text-purple-500" />
                                                <span>AI 视频</span>
                                                {selectedGenerationModel === 'volcengine-seedance-pro' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>

                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-white/70 hover:bg-white/20 hover:text-white"
                                onClick={() => onGenerateVideo(selectedGenerationModel)}
                                disabled={generatingVideoPanel === panel.id}
                                title={`重新生成视频 (${selectedGenerationModel === 'volcengine-seedance-pro' ? 'AI' : '动效'})`}
                            >
                                {generatingVideoPanel === panel.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <RotateCcw className="h-3.5 w-3.5" />
                                )}
                            </Button>
                        </div>
                    ) : (
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-l-full rounded-r-none px-3 text-white hover:bg-white/20 hover:text-white gap-1.5 font-normal border-r border-white/10"
                                onClick={() => onGenerateVideo(selectedGenerationModel)}
                                disabled={generatingVideoPanel === panel.id}
                                title="生成视频"
                            >
                                {generatingVideoPanel === panel.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Video className="h-3.5 w-3.5" />
                                )}
                                生成视频
                            </Button>

                            {/* Quick Model Toggle with Click */}
                            <div className="relative">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-6 rounded-r-full rounded-l-none text-white/70 hover:bg-white/20 hover:text-white"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowModelSelector(!showModelSelector);
                                    }}
                                >
                                    <ChevronRight className={cn("h-3 w-3 transition-transform duration-200", showModelSelector ? "-rotate-90" : "rotate-90")} />
                                </Button>

                                {/* Explicit Dropdown Menu */}
                                {showModelSelector && (
                                    <>
                                        <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setShowModelSelector(false)}
                                        />
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-popover rounded-md shadow-lg border border-border overflow-hidden py-1 z-50">
                                            <button
                                                className={cn(
                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                    selectedGenerationModel === 'local-ffmpeg' && "bg-muted/50 font-medium"
                                                )}
                                                onClick={() => {
                                                    onSetGenerationModel('local-ffmpeg');
                                                    setShowModelSelector(false);
                                                }}
                                            >
                                                <Video className="h-3 w-3 text-blue-500" />
                                                <span>基础动效</span>
                                                {selectedGenerationModel === 'local-ffmpeg' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                            </button>
                                            <button
                                                className={cn(
                                                    "w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex items-center gap-2",
                                                    selectedGenerationModel === 'volcengine-seedance-pro' && "bg-muted/50 font-medium"
                                                )}
                                                onClick={() => {
                                                    onSetGenerationModel('volcengine-seedance-pro');
                                                    setShowModelSelector(false);
                                                }}
                                            >
                                                <Sparkles className="h-3 w-3 text-purple-500" />
                                                <span>AI 视频</span>
                                                {selectedGenerationModel === 'volcengine-seedance-pro' && <CheckSquare className="h-3 w-3 ml-auto opacity-50" />}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
