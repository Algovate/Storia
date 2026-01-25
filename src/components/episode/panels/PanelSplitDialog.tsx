"use client";

import { useState, useEffect } from "react";
import { Button, Textarea, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Label } from "@/components/ui";
import { Loader2, Scissors, AlertCircle } from "lucide-react";
import type { Panel } from "@/types/episode";
import type { SplitPanelOptions } from "@/hooks/panels/usePanelSplit";
import { suggestPanelSplit } from "@/lib/panels/splitUtils";

interface PanelSplitDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    panel: Panel;
    onSplit: (options: SplitPanelOptions) => Promise<void>;
    isSplitting?: boolean;
    toast: { error: (msg: string) => void };
}

export function PanelSplitDialog({
    isOpen,
    onOpenChange,
    panel,
    onSplit,
    isSplitting = false,
    toast,
}: PanelSplitDialogProps) {
    const [firstPanelAction, setFirstPanelAction] = useState("");
    const [secondPanelAction, setSecondPanelAction] = useState("");
    const [firstPanelStartFrameDescription, setFirstPanelStartFrameDescription] = useState<string | null>(null);
    const [secondPanelStartFrameDescription, setSecondPanelStartFrameDescription] = useState<string | null>(null);

    // Initialize form with panel action split suggestion
    useEffect(() => {
        if (isOpen && panel) {
            const suggestion = suggestPanelSplit(panel.action);
            setFirstPanelAction(suggestion.firstPanelAction);
            setSecondPanelAction(suggestion.secondPanelAction);

            // Preserve original startFrameDescription for first panel
            setFirstPanelStartFrameDescription(panel.startFrameDescription ?? null);
            setSecondPanelStartFrameDescription(null);
        }
    }, [isOpen, panel]);

    const handleSplit = async () => {
        if (!firstPanelAction.trim() || !secondPanelAction.trim()) {
            toast.error("两个分镜的 action 都不能为空");
            return;
        }

        try {
            const options: SplitPanelOptions = {
                firstPanelAction: firstPanelAction.trim(),
                secondPanelAction: secondPanelAction.trim(),
                firstPanelStartFrameDescription: firstPanelStartFrameDescription?.trim() || null,
                secondPanelStartFrameDescription: secondPanelStartFrameDescription?.trim() || null,
            };

            await onSplit(options);
            onOpenChange(false);
        } catch {
            // Error already handled in parent
        }
    };


    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange} className="max-w-3xl">
            <DialogContent className="max-h-[90vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-primary/10 rounded-full">
                            <Scissors className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <DialogTitle>拆分分镜 #{panel.order + 1}</DialogTitle>
                            <p className="text-sm text-muted-foreground mt-1">
                                将一个分镜拆分为两个分镜。拆分后需要重新生成图片和 Shot Timeline。
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent space-y-6 py-4">
                    {/* Original Panel Info */}
                    <div className="bg-muted/30 rounded-lg p-4 border border-border/50">
                        <div className="flex items-start gap-2 mb-2">
                            <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5" />
                            <div className="flex-1">
                                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                    原分镜内容
                                </Label>
                                <p className="text-sm mt-1 text-foreground">{panel.action}</p>
                                {panel.startFrameDescription && (
                                    <div className="mt-2">
                                        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                            首帧描述
                                        </Label>
                                        <p className="text-xs mt-1 text-muted-foreground">{panel.startFrameDescription}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* First Panel */}
                    <div className="space-y-3">
                        <div>
                            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                第一个分镜 Action
                            </Label>
                            <Textarea
                                value={firstPanelAction}
                                onChange={(e) => setFirstPanelAction(e.target.value)}
                                placeholder="输入第一个分镜的动作描述..."
                                className="mt-2 min-h-[100px] text-sm"
                                disabled={isSplitting}
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                第一个分镜首帧描述（可选）
                            </Label>
                            <Textarea
                                value={firstPanelStartFrameDescription || ""}
                                onChange={(e) => setFirstPanelStartFrameDescription(e.target.value || null)}
                                placeholder="留空则保留原分镜的首帧描述..."
                                className="mt-2 min-h-[80px] text-sm"
                                disabled={isSplitting}
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                如果留空，将保留原分镜的首帧描述（如果有）
                            </p>
                        </div>
                    </div>

                    {/* Second Panel */}
                    <div className="space-y-3">
                        <div>
                            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                第二个分镜 Action
                            </Label>
                            <Textarea
                                value={secondPanelAction}
                                onChange={(e) => setSecondPanelAction(e.target.value)}
                                placeholder="输入第二个分镜的动作描述..."
                                className="mt-2 min-h-[100px] text-sm"
                                disabled={isSplitting}
                            />
                        </div>
                        <div>
                            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                第二个分镜首帧描述（可选）
                            </Label>
                            <Textarea
                                value={secondPanelStartFrameDescription || ""}
                                onChange={(e) => setSecondPanelStartFrameDescription(e.target.value || null)}
                                placeholder="输入第二个分镜的首帧描述..."
                                className="mt-2 min-h-[80px] text-sm"
                                disabled={isSplitting}
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                建议为新分镜提供首帧描述，以保持视觉连贯性
                            </p>
                        </div>
                    </div>

                    {/* Warning */}
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                            <div className="text-xs text-amber-800 dark:text-amber-200">
                                <p className="font-medium mb-1">拆分后需要重新生成：</p>
                                <ul className="list-disc list-inside space-y-0.5 ml-1">
                                    <li>图片（imageUrl）</li>
                                    <li>Shot Timeline 和网格图</li>
                                    <li>视频（videoUrl）</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                <DialogFooter className="border-t pt-3">
                    <Button
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={isSplitting}
                    >
                        取消
                    </Button>
                    <Button
                        onClick={handleSplit}
                        disabled={!firstPanelAction.trim() || !secondPanelAction.trim() || isSplitting}
                        className="min-w-[100px]"
                    >
                        {isSplitting ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                拆分中...
                            </>
                        ) : (
                            <>
                                <Scissors className="h-4 w-4 mr-2" />
                                确认拆分
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
