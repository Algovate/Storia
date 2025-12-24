"use client";

import { Button, Card, CardContent, Badge } from "@/components/ui";
import { Loader2, Wand2, RotateCcw, CheckCircle, XCircle, Clock } from "lucide-react";
import { PANEL_STATUS_CONFIG } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface PanelGenerateCardProps {
    panel: Panel;
    index: number;
    isGenerating: boolean;
    isRegenerating: boolean;
    onRegenerate: () => void;
}

export function PanelGenerateCard({
    panel,
    index,
    isGenerating,
    isRegenerating,
    onRegenerate,
}: PanelGenerateCardProps) {
    const statusConfig = PANEL_STATUS_CONFIG[panel.status as keyof typeof PANEL_STATUS_CONFIG];
    const hasImage = !!panel.imageUrl;

    return (
        <Card
            className={cn(
                "overflow-hidden transition-all hover:shadow-lg relative",
                (isGenerating || isRegenerating) && "ring-2 ring-primary shadow-xl"
            )}
        >
            {/* Panel image */}
            <div className="aspect-[4/3] bg-gradient-to-br from-muted to-muted/50 relative group">
                {hasImage && !isRegenerating ? (
                    <>
                        <img
                            src={panel.imageUrl!}
                            alt={`Panel ${index + 1}`}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <Button
                                size="sm"
                                variant="secondary"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onRegenerate();
                                }}
                                disabled={isRegenerating || isGenerating}
                                className="shadow-lg"
                            >
                                <RotateCcw className="h-3 w-3 mr-1" />
                                重新生成
                            </Button>
                        </div>
                    </>
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                        {isGenerating || isRegenerating ? (
                            <div className="text-center">
                                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-3" />
                                <span className="text-sm font-medium text-foreground">
                                    {isRegenerating ? "重新生成中..." : "生成中..."}
                                </span>
                                <div className="mt-2 text-xs text-muted-foreground">
                                    分镜 {index + 1}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center">
                                <Wand2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                                <span className="text-sm text-muted-foreground">待生成</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Panel number badge */}
                <div className="absolute top-3 left-3 h-7 w-7 rounded-lg bg-black/70 backdrop-blur-sm text-white flex items-center justify-center text-xs font-bold shadow-lg">
                    {index + 1}
                </div>

                {/* Status icon */}
                {hasImage && (
                    <div className="absolute top-3 right-3">
                        {panel.status === "APPROVED" ? (
                            <div className="h-7 w-7 rounded-lg bg-green-500 flex items-center justify-center shadow-lg">
                                <CheckCircle className="h-4 w-4 text-white" />
                            </div>
                        ) : panel.status === "REJECTED" ? (
                            <div className="h-7 w-7 rounded-lg bg-red-500 flex items-center justify-center shadow-lg">
                                <XCircle className="h-4 w-4 text-white" />
                            </div>
                        ) : (
                            <div className="h-7 w-7 rounded-lg bg-blue-500 flex items-center justify-center shadow-lg">
                                <CheckCircle className="h-4 w-4 text-white" />
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Panel info */}
            <CardContent className="p-4 space-y-2">
                <p className="text-sm font-medium line-clamp-2 leading-snug">{panel.action}</p>
                {panel.dialogue && (
                    <p className="text-xs text-muted-foreground italic line-clamp-1">
                        "{panel.dialogue}"
                    </p>
                )}
                <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex items-center gap-2">
                        {hasImage && !isRegenerating ? (
                            <Badge variant="outline" className="text-xs">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                已生成
                            </Badge>
                        ) : (
                            <Badge variant="outline" className="text-xs">
                                <Clock className="h-3 w-3 mr-1" />
                                {isRegenerating ? "重新生成中" : "待生成"}
                            </Badge>
                        )}
                        {panel.status && statusConfig && (
                            <Badge variant="secondary" className="text-xs">
                                {statusConfig.label}
                            </Badge>
                        )}
                    </div>
                    {hasImage && !isRegenerating && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={onRegenerate}
                            disabled={isRegenerating || isGenerating}
                            className="h-6 text-xs"
                        >
                            <RotateCcw className="h-3 w-3 mr-1" />
                            重新生成
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

