import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/Dialog";
import { Button, Switch, Label } from "@/components/ui";
import { Loader2, Download, X } from "lucide-react";
import { useFullScript } from "@/hooks/useFullScript";
import { downloadTextFile } from "@/lib/utils/fileDownload";

interface FullScriptDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
}

export function FullScriptDialog({ open, onOpenChange, episodeId }: FullScriptDialogProps) {
    const [includeShotTimeline, setIncludeShotTimeline] = useState(false);

    const { data, isLoading, error, fetchScript, reset } = useFullScript({
        episodeId,
        groupByScene: true,
        includeSceneInfo: true,
        includeCameraInfo: true,
        includeDuration: true,
        includeShotTimeline,
    });

    useEffect(() => {
        if (open && episodeId) {
            fetchScript();
        } else {
            reset();
            // Optional: reset toggle state when closing?
            // setIncludeShotTimeline(false); 
        }
    }, [open, episodeId, fetchScript, reset]);

    const handleDownload = () => {
        if (!data?.script) return;
        downloadTextFile(data.script, `episode-${episodeId}-script.txt`);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-5xl w-full">
            <DialogContent className="max-h-[90vh] flex flex-col p-0">
                <DialogHeader className="px-6 py-4 border-b">
                    <div className="flex items-center justify-between">
                        <DialogTitle>完整剧本</DialogTitle>
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <Switch
                                    id="shot-timeline"
                                    checked={includeShotTimeline}
                                    onCheckedChange={setIncludeShotTimeline}
                                />
                                <Label htmlFor="shot-timeline" className="text-sm font-normal cursor-pointer text-muted-foreground">
                                    包含 Shot Timeline
                                </Label>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => onOpenChange(false)}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                    {data && (data.sceneCount > 0 || data.panelCount > 0) && (
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            {data.sceneCount > 0 && <span>{data.sceneCount} 个场景</span>}
                            {data.panelCount > 0 && <span>{data.panelCount} 个分镜</span>}
                        </div>
                    )}
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-col">
                    {isLoading ? (
                        <div className="flex-1 flex items-center justify-center py-16">
                            <div className="flex flex-col items-center gap-4">
                                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                <p className="text-sm text-muted-foreground">正在生成剧本...</p>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="flex-1 flex items-center justify-center py-16">
                            <div className="flex flex-col items-center gap-4 text-center px-6">
                                <p className="text-sm text-destructive">{error}</p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={fetchScript}
                                >
                                    重试
                                </Button>
                            </div>
                        </div>
                    ) : data?.script ? (
                        <div className="flex-1 overflow-y-auto custom-scrollbar bg-background">
                            <div className="max-w-[900px] mx-auto py-8 px-12">
                                <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-foreground">
                                    {data.script}
                                </pre>
                            </div>
                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center py-16">
                            <p className="text-sm text-muted-foreground">暂无剧本内容</p>
                        </div>
                    )}
                </div>

                <DialogFooter className="px-6 py-4 border-t">
                    <div className="flex items-center justify-between w-full">
                        <Button
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            关闭
                        </Button>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={fetchScript}
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                        刷新中
                                    </>
                                ) : (
                                    "刷新"
                                )}
                            </Button>
                            {data?.script && (
                                <Button
                                    onClick={handleDownload}
                                    variant="default"
                                >
                                    <Download className="h-4 w-4 mr-2" />
                                    下载
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
