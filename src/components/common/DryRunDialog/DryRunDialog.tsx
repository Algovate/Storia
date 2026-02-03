/**
 * DryRunDialog - Main component
 * Refactored version using extracted sub-components
 */

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/Button";
import { Copy, Terminal, Image as ImageIcon, Wand2, Settings2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

import { useState, useEffect } from "react";
import { useToast } from "@/components/ui/Toast";

// Import types and sub-components
import type { DryRunDialogProps, DryRunResult } from './types';
import { MetadataCard } from './components/MetadataCard';
import { GridImageSection } from './components/GridImageSection';
import { ReferenceImagesPanel } from './components/ReferenceImagesPanel';
import { classifyReferenceImages, findGridImage } from './utils/imageClassifier';

export function DryRunDialog({
    open,
    onOpenChange,
    data,
    isLoading,
    onRun
}: DryRunDialogProps) {
    const { success } = useToast();
    const [editedPrompt, setEditedPrompt] = useState<string>("");
    const [activeTab, setActiveTab] = useState<string>("positive");

    // Grid Logic
    const [useGridReference, setUseGridReference] = useState(false);
    const [gridImageUrl, setGridImageUrl] = useState<string | null>(null);

    // Reset state when data changes
    useEffect(() => {
        if (open && data) {
            setEditedPrompt(data.prompt || "");

            // Detect grid image
            const gridImg = findGridImage(data.referenceImages, data.inputs);
            if (gridImg) {
                setGridImageUrl(gridImg.data);
                setUseGridReference(true);
            } else {
                setGridImageUrl(null);
                setUseGridReference(false);
            }
        } else if (!open) {
            setEditedPrompt("");
            setGridImageUrl(null);
            setUseGridReference(false);
        }
    }, [open, data]);

    const handleRunClick = () => {
        if (!data || !onRun) return;

        const finalInputs = { ...data.inputs } as Record<string, unknown>;

        // If Grid is enabled, override start image
        if (useGridReference && gridImageUrl) {
            finalInputs.imageUrl = gridImageUrl;
            finalInputs.startImage = gridImageUrl;
        }

        onRun({
            ...data,
            prompt: editedPrompt,
            inputs: finalInputs
        });
        onOpenChange(false);
    };

    const handleCopyPrompt = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        success(`${label}已复制`);
    };

    // Classify images for display
    const classifiedImages = data ? classifyReferenceImages(data.referenceImages, data.inputs) : [];

    if (!data && !isLoading) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-[95vw] w-full">
            <DialogContent className="h-[95vh] max-h-[95vh] flex flex-col p-6 gap-0">
                <DialogHeader className="mb-4 shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                        <Terminal className="w-5 h-5 text-emerald-500" />
                        生成预演 (Dry Run)
                    </DialogTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                        查看并调整用于生成的具体提示词和配置。
                    </p>
                </DialogHeader>

                {/* Metadata Card */}
                {data && (
                    <MetadataCard
                        mediaType={data.mediaType}
                        metadata={data.metadata}
                    />
                )}

                {isLoading ? (
                    <div className="flex-1 min-h-0 flex items-center justify-center">
                        <div className="text-center space-y-3">
                            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
                            <p className="text-sm text-muted-foreground">正在准备上下文...</p>
                        </div>
                    </div>
                ) : data?.error ? (
                    <div className="p-4 bg-destructive/10 text-destructive rounded-md border border-destructive/20">
                        <h4 className="font-semibold mb-1">预览失败</h4>
                        <p className="text-sm">{data.error}</p>
                    </div>
                ) : data ? (
                    <>
                        {/* Main Grid Content */}
                        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-hidden">
                            {/* LEFT PANEL: PROMPTS */}
                            <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
                                <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                                    <span className="text-muted-foreground">{'>'}</span>
                                    <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                                        提示词与参数 (可编辑)
                                    </h3>
                                </div>

                                <div className="flex flex-col flex-1 min-h-0 h-full">
                                    {/* Tab selector if system prompt exists */}
                                    {data.systemPrompt && (
                                        <div className="px-4 pt-3 pb-0 shrink-0">
                                            <div className="grid w-full grid-cols-2 lg:w-fit mb-2 bg-muted p-1 rounded-md h-9 text-muted-foreground items-center">
                                                <button
                                                    onClick={() => setActiveTab("positive")}
                                                    className={cn(
                                                        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all",
                                                        activeTab === "positive" ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                                    )}
                                                >
                                                    正向提示词 (Positive)
                                                </button>
                                                <button
                                                    onClick={() => setActiveTab("system")}
                                                    className={cn(
                                                        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all",
                                                        activeTab === "system" ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                                    )}
                                                >
                                                    系统提示词 (System)
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Positive Prompt */}
                                    {activeTab === "positive" && (
                                        <div className={cn("flex-1 min-h-0 p-3 flex flex-col h-full", data.systemPrompt ? "pt-0" : "mt-2")}>
                                            <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed relative focus-within:ring-1 focus-within:ring-ring transition-all h-full">
                                                <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                                    <span className="text-[10px] uppercase font-bold tracking-wider">Positive Prompt</span>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-4 w-4 hover:bg-transparent hover:text-foreground"
                                                        onClick={() => handleCopyPrompt(editedPrompt, "正向提示词")}
                                                    >
                                                        <Copy className="w-3 h-3" />
                                                    </Button>
                                                </div>
                                                <textarea
                                                    value={editedPrompt}
                                                    onChange={(e) => setEditedPrompt(e.target.value)}
                                                    className="flex-1 w-full bg-transparent border-none resize-none focus:outline-none text-foreground/90 p-0"
                                                    style={{ height: '100%' }}
                                                    placeholder="正向提示词..."
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* System Prompt */}
                                    {activeTab === "system" && data.systemPrompt && (
                                        <div className="flex-1 min-h-0 p-3 pt-0 flex flex-col h-full">
                                            <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed h-full">
                                                <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                                    <span className="text-[10px] uppercase font-bold tracking-wider">System Prompt</span>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-4 w-4 hover:bg-transparent hover:text-foreground"
                                                        onClick={() => handleCopyPrompt(data.systemPrompt!, "系统提示词")}
                                                    >
                                                        <Copy className="w-3 h-3" />
                                                    </Button>
                                                </div>
                                                <div className="flex-1 overflow-y-auto text-foreground/90 whitespace-pre-wrap leading-relaxed">
                                                    {data.systemPrompt}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* RIGHT PANEL: REFERENCE ASSETS */}
                            <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
                                <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                                    <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                                        参考资产
                                    </h3>
                                </div>

                                <ScrollArea className="flex-1 bg-muted/5">
                                    <div className="p-4 space-y-6">
                                        {/* Grid Image Section */}
                                        <GridImageSection
                                            gridImageUrl={gridImageUrl}
                                            useGridReference={useGridReference}
                                            onToggleGrid={setUseGridReference}
                                        />

                                        {/* Reference Images */}
                                        {classifiedImages.length > 0 ? (
                                            <ReferenceImagesPanel images={classifiedImages} />
                                        ) : gridImageUrl ? null : (
                                            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground opacity-50 space-y-2">
                                                <ImageIcon className="w-8 h-8 stroke-1" />
                                                <span className="text-xs font-mono">暂无参考资产</span>
                                            </div>
                                        )}
                                    </div>
                                </ScrollArea>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="mt-6 border-t pt-4 flex items-center justify-between gap-4 shrink-0">
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-full">
                                    <Settings2 className="w-3.5 h-3.5" />
                                    <span className="opacity-70">目标模型:</span>
                                    <code className="font-mono font-medium">{data.model || "N/A"}</code>
                                </div>
                                {data.aspectRatio && (
                                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-full">
                                        <span className="opacity-70">宽高比:</span>
                                        <code className="font-mono font-medium">{data.aspectRatio}</code>
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="ghost" onClick={() => onOpenChange(false)}>
                                    取消
                                </Button>
                                {onRun && (
                                    <Button onClick={handleRunClick} className="gap-2 min-w-[120px]">
                                        <Wand2 className="w-4 h-4" />
                                        使用此配置生成
                                    </Button>
                                )}
                            </div>
                        </div>
                    </>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
