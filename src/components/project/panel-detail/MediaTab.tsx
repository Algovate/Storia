"use client";

import { useState } from "react";
import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Music, Video, Loader2, Wand2, Sparkles } from "lucide-react";
import type { Panel } from "@/types/project";

interface MediaTabProps {
    panel: Panel;
    hasImage: boolean;
    hasAudio: boolean;
    hasVideo: boolean;
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: (model: string) => Promise<void>;
    isGeneratingAudio?: boolean;
    isGeneratingVideo?: boolean;
}

const VIDEO_MODELS = [
    { id: 'local-ffmpeg', label: '动效视频', description: 'Ken Burns 效果' },
    { id: 'volcengine-seedance-pro', label: 'AI视频', description: '火山引擎 Seedance' },
];

export function MediaTab({
    panel,
    hasImage,
    hasAudio,
    hasVideo,
    onGenerateAudio,
    onGenerateVideo,
    isGeneratingAudio = false,
    isGeneratingVideo = false,
}: MediaTabProps) {
    const [selectedModel, setSelectedModel] = useState('local-ffmpeg');

    if (!hasImage) {
        return (
            <div className="text-center py-8 text-muted-foreground">
                <p className="text-sm">请先生成漫画图片</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Audio section */}
            <Card className="border shadow-sm">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <Music className="h-4 w-4 text-purple-500" />
                            <span className="font-medium text-sm">配音</span>
                        </div>
                        {hasAudio && (
                            <Badge variant="secondary" className="bg-purple-500/10 text-purple-600">
                                已生成
                            </Badge>
                        )}
                    </div>

                    {hasAudio && panel.audioUrl && (
                        <audio
                            src={panel.audioUrl}
                            controls
                            className="w-full h-8 mb-3"
                        />
                    )}

                    <Button
                        onClick={onGenerateAudio}
                        disabled={isGeneratingAudio || !panel.dialogue}
                        variant={hasAudio ? "outline" : "default"}
                        size="sm"
                        className="w-full"
                    >
                        <span className="inline-flex items-center">
                            {isGeneratingAudio ? (
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            ) : (
                                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                            )}
                        </span>
                        {hasAudio ? "重新生成" : "生成配音"}
                    </Button>
                    {!panel.dialogue && !panel.narration && (
                        <p className="text-xs text-muted-foreground mt-2">
                            需要添加对话或旁白才能生成配音
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Video section */}
            <Card className="border shadow-sm">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <Video className="h-4 w-4 text-green-500" />
                            <span className="font-medium text-sm">视频</span>
                        </div>
                        {hasVideo && (
                            <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                                已生成
                            </Badge>
                        )}
                    </div>

                    {hasVideo && panel.videoUrl ? (
                        <div className="relative mb-3">
                            <video
                                src={panel.videoUrl}
                                controls
                                className="w-full rounded-lg"
                            />
                            {panel.videoModel && (
                                <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                                    {panel.videoModel.includes('volcengine') ? (
                                        <>
                                            <Wand2 className="h-3 w-3 text-purple-400" />
                                            <span>AI视频 (Volcengine)</span>
                                        </>
                                    ) : (
                                        <>
                                            <Video className="h-3 w-3 text-blue-400" />
                                            <span>动效视频 (Local)</span>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : isGeneratingVideo ? (
                        <div className="w-full h-32 rounded-lg mb-3 bg-primary/5 border border-primary/20 flex flex-col items-center justify-center gap-2">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            <span className="text-sm text-primary font-medium">正在生成视频...</span>
                            <span className="text-xs text-muted-foreground">
                                {selectedModel.includes('volcengine') ? 'AI视频生成中，约需30-60秒' : '处理中...'}
                            </span>
                        </div>
                    ) : (
                        <div className="w-full h-32 rounded-lg mb-3 bg-muted/30 border border-dashed border-muted-foreground/20 flex items-center justify-center">
                            <span className="text-sm text-muted-foreground">暂无视频</span>
                        </div>
                    )}

                    {/* Model selector */}
                    <div className="mb-3 flex gap-2">
                        {VIDEO_MODELS.map((model) => (
                            <button
                                key={model.id}
                                onClick={() => setSelectedModel(model.id)}
                                disabled={isGeneratingVideo}
                                className={`flex-1 p-2 rounded-lg text-xs border transition-all ${selectedModel === model.id
                                    ? 'border-primary bg-primary/5 text-primary'
                                    : 'border-border hover:border-muted-foreground/30'
                                    }`}
                            >
                                <div className="flex items-center justify-center gap-1.5">
                                    {model.id.includes('volcengine') && <Sparkles className="h-3 w-3" />}
                                    <span className="font-medium">{model.label}</span>
                                </div>
                                <div className="text-muted-foreground text-[10px] mt-0.5">{model.description}</div>
                            </button>
                        ))}
                    </div>

                    <Button
                        onClick={() => onGenerateVideo?.(selectedModel)}
                        disabled={isGeneratingVideo}
                        variant={hasVideo ? "outline" : "default"}
                        size="sm"
                        className="w-full"
                    >
                        <span className="inline-flex items-center">
                            {isGeneratingVideo ? (
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            ) : selectedModel.includes('volcengine') ? (
                                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                            ) : (
                                <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                            )}
                        </span>
                        {hasVideo ? "重新生成" : "生成视频"}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}

