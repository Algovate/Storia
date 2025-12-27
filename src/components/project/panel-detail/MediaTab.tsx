"use client";

import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Music, Video, Loader2, Wand2 } from "lucide-react";
import type { Panel } from "@/types/project";

interface MediaTabProps {
    panel: Panel;
    hasImage: boolean;
    hasAudio: boolean;
    hasVideo: boolean;
    onGenerateAudio?: () => Promise<void>;
    onGenerateVideo?: () => Promise<void>;
    isGeneratingAudio?: boolean;
    isGeneratingVideo?: boolean;
}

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
                            <span className="font-medium text-sm">动效视频</span>
                        </div>
                        {hasVideo && (
                            <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                                已生成
                            </Badge>
                        )}
                    </div>

                    {hasVideo && panel.videoUrl && (
                        <video
                            src={panel.videoUrl}
                            controls
                            className="w-full rounded-lg mb-3"
                        />
                    )}

                    <Button
                        onClick={onGenerateVideo}
                        disabled={isGeneratingVideo}
                        variant={hasVideo ? "outline" : "default"}
                        size="sm"
                        className="w-full"
                    >
                        <span className="inline-flex items-center">
                            {isGeneratingVideo ? (
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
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
