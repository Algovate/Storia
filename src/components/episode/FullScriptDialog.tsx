"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/Dialog";
import { Button } from "@/components/ui";
import { Loader2, Download, X } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface FullScriptDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
}

export function FullScriptDialog({ open, onOpenChange, episodeId }: FullScriptDialogProps) {
    const [script, setScript] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [panelCount, setPanelCount] = useState<number>(0);
    const [sceneCount, setSceneCount] = useState<number>(0);

    useEffect(() => {
        if (open && episodeId) {
            fetchScript();
        } else {
            // Reset state when dialog closes
            setScript(null);
            setError(null);
            setPanelCount(0);
            setSceneCount(0);
        }
    }, [open, episodeId]);

    const fetchScript = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await fetch(`/api/episodes/${episodeId}/script/generate?groupByScene=true&includeSceneInfo=true&includeCameraInfo=true&includeDuration=true`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "生成剧本失败");
            }

            setScript(data.script || "");
            setPanelCount(data.panelCount || 0);
            setSceneCount(data.sceneCount || 0);
        } catch (err) {
            const message = err instanceof Error ? err.message : "生成剧本时发生错误";
            setError(message);
            console.error("Failed to generate script:", err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDownload = () => {
        if (!script) return;

        const blob = new Blob([script], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `episode-${episodeId}-script.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-5xl w-full">
            <DialogContent className="max-h-[90vh] flex flex-col p-0">
                <DialogHeader className="px-6 py-4 border-b">
                    <div className="flex items-center justify-between">
                        <DialogTitle>完整剧本</DialogTitle>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onOpenChange(false)}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                    {(panelCount > 0 || sceneCount > 0) && (
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            {sceneCount > 0 && <span>{sceneCount} 个场景</span>}
                            {panelCount > 0 && <span>{panelCount} 个分镜</span>}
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
                    ) : script ? (
                        <div className="flex-1 overflow-y-auto custom-scrollbar bg-white dark:bg-zinc-950">
                            <div className="max-w-[900px] mx-auto py-8 px-12">
                                <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-foreground/90">
                                    {script}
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
                            {script && (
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
