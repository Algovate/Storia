import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
// Tabs removed
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/Button";
import { Copy, Terminal, Image as ImageIcon, FileJson, Wand2, Settings2, Video } from "lucide-react";
import { Textarea } from "@/components/ui/Textarea";
import { Loader2, Grid3X3, RefreshCw } from "lucide-react";

import { useState, useRef, useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import Image from "next/image";

interface DryRunResult {
    panelId?: string;
    prompt: string;
    negativePrompt?: string;
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    model: string;
    aspectRatio?: string;
    styleContext?: Record<string, unknown>;
    shotSpec?: Record<string, unknown>;
    inputs?: Record<string, unknown>;
    systemPrompt?: string;
    error?: string;
}

interface DryRunDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    data: DryRunResult | null;
    isLoading: boolean;
    onRun?: (data: DryRunResult) => void;
}

export function DryRunDialog({
    open,
    onOpenChange,
    data,
    isLoading,
    onRun
}: DryRunDialogProps) {
    const { success } = useToast();
    const [editedPrompt, setEditedPrompt] = useState<string>("");
    const [editedReferences, setEditedReferences] = useState<Array<{ data: string; mimeType?: string; label?: string }>>([]);
    const [activeTab, setActiveTab] = useState<string>("positive");

    // Grid Logic
    const [useGridReference, setUseGridReference] = useState(false);
    const [gridImageUrl, setGridImageUrl] = useState<string | null>(null);
    const [isGeneratingGrid, setIsGeneratingGrid] = useState(false);
    const [gridError, setGridError] = useState<string | null>(null);

    // Reset state when data changes
    useEffect(() => {
        if (open && data) {
            setEditedPrompt(data.prompt);
            setEditedReferences(data.referenceImages || []);
        } else if (!open) {
            setEditedPrompt("");
            setEditedReferences([]);
        }
    }, [open, data]);

    const handleRunClick = () => {
        if (!data || !onRun) return;

        const finalInputs = { ...data.inputs } as Record<string, unknown>;

        // If Grid is enabled and present, override startImage/imageUrl
        if (useGridReference && gridImageUrl) {
            finalInputs.imageUrl = gridImageUrl;
            finalInputs.startImage = gridImageUrl;
            console.log("Using Reference Grid as Start Image");
        }

        onRun({
            ...data,
            prompt: editedPrompt,
            referenceImages: editedReferences,
            inputs: finalInputs
        });
        onOpenChange(false);
    };

    const handleGenerateGrid = async () => {
        // Collect all available image URLs
        const urls: string[] = [];
        // 1. Start Frame
        if (data?.inputs?.imageUrl) urls.push(data.inputs.imageUrl as string);
        else if (data?.inputs?.startImage) urls.push(data.inputs.startImage as string);

        // 2. References
        const refImages = data?.referenceImages || [];
        refImages.forEach(img => {
            // Avoid duplicates
            if (!urls.includes(img.data)) {
                urls.push(img.data);
            }
        });

        if (urls.length === 0) {
            setGridError("没有可用的参考图片");
            return;
        }

        setIsGeneratingGrid(true);
        setGridError(null);

        try {
            const response = await fetch('/api/tools/reference-grid', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageUrls: urls })
            });

            if (!response.ok) throw new Error("生成失败");

            const blob = await response.blob();
            // Convert to base64 data URI for easier handling downstream (sora2Adapter)
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => {
                const base64data = reader.result as string;
                setGridImageUrl(base64data);
                setUseGridReference(true);
                setIsGeneratingGrid(false);
            };
        } catch (error) {
            console.error(error);
            setGridError("拼图生成失败");
            setIsGeneratingGrid(false);
        }
    };

    if (!data && !isLoading) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-[95vw] w-full">
            <DialogContent className="h-[95vh] max-h-[95vh] flex flex-col p-6 gap-0">
                <DialogHeader className="mb-4 shrink-0 flex flex-row items-center justify-between">
                    <div>
                        <DialogTitle className="flex items-center gap-2">
                            <Terminal className="w-5 h-5 text-emerald-500" />
                            生成预演 (Dry Run)
                        </DialogTitle>
                        <p className="text-sm text-muted-foreground mt-1">
                            查看并调整发送给 AI 模型的具体提示词和配置。
                        </p>
                    </div>
                </DialogHeader>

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
                                    {data.systemPrompt && (
                                        <div className="px-4 pt-3 pb-0 shrink-0">
                                            <div className="grid w-full grid-cols-2 lg:w-fit mb-2 bg-muted p-1 rounded-md h-9 text-muted-foreground items-center">
                                                <button
                                                    onClick={() => setActiveTab("positive")}
                                                    className={cn(
                                                        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                                                        activeTab === "positive" ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                                    )}
                                                >
                                                    正向提示词 (Positive)
                                                </button>
                                                <button
                                                    onClick={() => setActiveTab("system")}
                                                    className={cn(
                                                        "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                                                        activeTab === "system" ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                                    )}
                                                >
                                                    系统提示词 (System)
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {activeTab === "positive" && (
                                        <div className={cn("flex-1 min-h-0 p-3 flex flex-col relative group h-full", data.systemPrompt ? "pt-0 mt-0" : "mt-2")}>
                                            <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed relative focus-within:ring-1 focus-within:ring-ring transition-all h-full">
                                                <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                                    <span className="text-[10px] uppercase font-bold tracking-wider">Positive Prompt</span>
                                                    <Button variant="ghost" size="icon" className="h-4 w-4 hover:bg-transparent hover:text-foreground" onClick={() => {
                                                        navigator.clipboard.writeText(editedPrompt);
                                                        success("已复制");
                                                    }}>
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

                                    {activeTab === "system" && (
                                        <div className="flex-1 min-h-0 mt-0 p-3 pt-0 flex flex-col relative group h-full">
                                            {data.systemPrompt && (
                                                <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed relative focus-within:ring-1 focus-within:ring-ring transition-all h-full">
                                                    <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                                        <span className="text-[10px] uppercase font-bold tracking-wider">System Prompt</span>
                                                        <Button variant="ghost" size="icon" className="h-4 w-4 hover:bg-transparent hover:text-foreground" onClick={() => {
                                                            navigator.clipboard.writeText(data.systemPrompt || '');
                                                            success("已复制");
                                                        }}>
                                                            <Copy className="w-3 h-3" />
                                                        </Button>
                                                    </div>
                                                    <div className="flex-1 overflow-y-auto text-foreground/90 whitespace-pre-wrap leading-relaxed">
                                                        {data.systemPrompt}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* RIGHT PANEL: REFERENCE ASSETS */}
                            <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
                                <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                                    <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                                        参考资产 (可调整)
                                    </h3>
                                    <div className="ml-auto flex items-center gap-2">
                                        {gridImageUrl && (
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    id="useGrid"
                                                    checked={useGridReference}
                                                    onChange={(e) => setUseGridReference(e.target.checked)}
                                                    className="w-3.5 h-3.5"
                                                />
                                                <label htmlFor="useGrid" className="text-[10px] cursor-pointer text-muted-foreground select-none">
                                                    使用拼图作为起始帧
                                                </label>
                                            </div>
                                        )}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-6 text-[10px] px-2 gap-1"
                                            onClick={handleGenerateGrid}
                                            disabled={isGeneratingGrid}
                                        >
                                            {isGeneratingGrid ? <Loader2 className="w-3 h-3 animate-spin" /> : <Grid3X3 className="w-3 h-3" />}
                                            {gridImageUrl ? "重新生成拼图" : "生成参考拼图"}
                                        </Button>
                                    </div>
                                </div>

                                <ScrollArea className="flex-1 bg-muted/5">
                                    <div className="p-4 space-y-6">
                                        {/* GRID PREVIEW SECTION */}
                                        {(gridImageUrl || isGeneratingGrid) && (
                                            <div className="space-y-2 border-b pb-4 border-dashed">
                                                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                                    <Grid3X3 className="w-3 h-3" />
                                                    参考图智能拼图预览 (Auto Grid)
                                                </h4>
                                                <div className="relative aspect-square w-full max-w-[240px] mx-auto border rounded-lg overflow-hidden bg-background shadow-sm ring-1 ring-border">
                                                    {isGeneratingGrid ? (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                                                            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                                                        </div>
                                                    ) : gridImageUrl ? (
                                                        <Image
                                                            src={gridImageUrl}
                                                            alt="Grid Preview"
                                                            fill
                                                            className="object-contain"
                                                            unoptimized
                                                        />
                                                    ) : null}
                                                </div>
                                                {gridError && <p className="text-[10px] text-destructive text-center">{gridError}</p>}
                                                {useGridReference && (
                                                    <p className="text-[10px] text-emerald-600 text-center font-medium bg-emerald-50 py-1 rounded">
                                                        已启用：此拼图将替代单张起始帧发送给 AI
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        {(() => {
                                            // Collect reference images from referenceImages array (primary source)
                                            // Note: inputs object may also contain the same images, so we only use referenceImages to avoid duplicates
                                            const allRefImages: Array<{ data: string; label: string; type: 'start' | 'char' | 'scene' | 'prop' | 'other' }> = [];

                                            // Use referenceImages array as the primary source
                                            if (data.referenceImages && data.referenceImages.length > 0) {
                                                data.referenceImages.forEach((img) => {
                                                    const label = img.label || 'unknown';
                                                    let type: 'char' | 'scene' | 'prop' | 'other' = 'other';
                                                    if (label.startsWith('ref_char') || label.includes('char')) {
                                                        type = 'char';
                                                    } else if (label.startsWith('ref_scene') || label.includes('scene')) {
                                                        type = 'scene';
                                                    } else if (label.startsWith('ref_prop') || label.includes('prop') || label.includes('item')) {
                                                        type = 'prop';
                                                    }
                                                    allRefImages.push({ data: img.data, label, type });
                                                });
                                            }

                                            // Explicitly check for Start Frame in inputs
                                            if (data.inputs) {
                                                const startImage = (data.inputs.imageUrl || data.inputs.startImage) as string;
                                                const endImage = (data.inputs.endImageUrl || data.inputs.endImage) as string;

                                                if (startImage && typeof startImage === 'string' && !allRefImages.some(img => img.data === startImage)) {
                                                    allRefImages.unshift({
                                                        data: startImage,
                                                        label: '起始帧 (Start Frame)',
                                                        type: 'start' as any // Temporary cast until we update type definition
                                                    });
                                                }
                                                // Also check for End Frame
                                                if (endImage && typeof endImage === 'string' && !allRefImages.some(img => img.data === endImage)) {
                                                    allRefImages.push({
                                                        data: endImage,
                                                        label: '结束帧 (End Frame)',
                                                        type: 'other'
                                                    });
                                                }
                                            }

                                            // Fallback: if referenceImages is not available, extract from inputs
                                            if (data.inputs && allRefImages.length === 0) {
                                                // Use a Set to track seen images to avoid duplicates
                                                const seenImages = new Set<string>();
                                                // Pre-populate with what we just added
                                                allRefImages.forEach(img => seenImages.add(img.data));

                                                Object.entries(data.inputs).forEach(([key, value]) => {
                                                    if (typeof value === 'string' &&
                                                        (value.startsWith('/') || value.startsWith('http') || value.startsWith('blob:') || value.startsWith('data:image'))) {
                                                        // Skip known keys we handled above
                                                        if (key === 'imageUrl' || key === 'startImage' || key === 'endImageUrl' || key === 'endImage') return;

                                                        // Skip if we've already seen this image URL
                                                        if (seenImages.has(value)) return;
                                                        seenImages.add(value);

                                                        let type: 'char' | 'scene' | 'prop' | 'other' = 'other';
                                                        if (key.startsWith('ref_char') || key.includes('char')) {
                                                            type = 'char';
                                                        } else if (key.startsWith('ref_scene') || key.includes('scene')) {
                                                            type = 'scene';
                                                        } else if (key.startsWith('ref_prop') || key.includes('prop') || key.includes('item')) {
                                                            type = 'prop';
                                                        }
                                                        allRefImages.push({ data: value, label: key, type });
                                                    }
                                                });
                                            }

                                            if (allRefImages.length === 0) {
                                                return (
                                                    <div className="flex flex-col items-center justify-center py-12 text-muted-foreground opacity-50 space-y-2">
                                                        <ImageIcon className="w-8 h-8 stroke-1" />
                                                        <span className="text-xs font-mono">暂无参考资产</span>
                                                    </div>
                                                );
                                            }

                                            // Group by type
                                            const startImages = allRefImages.filter(img => img.type === 'start');
                                            const charImages = allRefImages.filter(img => img.type === 'char');
                                            const sceneImages = allRefImages.filter(img => img.type === 'scene');
                                            const propImages = allRefImages.filter(img => img.type === 'prop');
                                            const otherImages = allRefImages.filter(img => img.type === 'other');

                                            return (
                                                <div className="space-y-4">
                                                    {/* Start Frame */}
                                                    {startImages.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">起始帧 (Start Frame)</h4>
                                                            <div className="grid grid-cols-2 gap-2">
                                                                {startImages.map((img, idx) => (
                                                                    <div key={`start-${idx}`} className="space-y-1">
                                                                        <div className="border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow ring-2 ring-primary/20">
                                                                            <div className="aspect-video relative bg-muted/20">
                                                                                <Image
                                                                                    src={img.data}
                                                                                    alt={img.label}
                                                                                    fill
                                                                                    className="object-contain p-1"
                                                                                    unoptimized
                                                                                />
                                                                            </div>
                                                                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                                                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                                                                    {img.label}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Character References */}
                                                    {charImages.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">角色参考</h4>
                                                            <div className="grid grid-cols-4 gap-2">
                                                                {charImages.map((img, idx) => (
                                                                    <div key={`char-${idx}`} className="space-y-1">
                                                                        <div className="border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow">
                                                                            <div className="aspect-square relative bg-muted/20">
                                                                                <Image
                                                                                    src={img.data}
                                                                                    alt={img.label}
                                                                                    fill
                                                                                    className="object-contain p-1"
                                                                                    unoptimized
                                                                                />
                                                                            </div>
                                                                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                                                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                                                                    {img.label}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Scene References */}
                                                    {sceneImages.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">场景参考</h4>
                                                            <div className="grid grid-cols-3 gap-2">
                                                                {sceneImages.map((img, idx) => (
                                                                    <div key={`scene-${idx}`} className="space-y-1">
                                                                        <div className="border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow">
                                                                            <div className="aspect-video relative bg-muted/20">
                                                                                <Image
                                                                                    src={img.data}
                                                                                    alt={img.label}
                                                                                    fill
                                                                                    className="object-contain p-1"
                                                                                    unoptimized
                                                                                />
                                                                            </div>
                                                                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                                                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                                                                    {img.label}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Item/Prop References */}
                                                    {propImages.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">道具参考</h4>
                                                            <div className="grid grid-cols-4 gap-2">
                                                                {propImages.map((img, idx) => (
                                                                    <div key={`prop-${idx}`} className="space-y-1">
                                                                        <div className="border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow">
                                                                            <div className="aspect-square relative bg-muted/20">
                                                                                <Image
                                                                                    src={img.data}
                                                                                    alt={img.label}
                                                                                    fill
                                                                                    className="object-contain p-1"
                                                                                    unoptimized
                                                                                />
                                                                            </div>
                                                                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                                                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                                                                    {img.label}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Other References */}
                                                    {otherImages.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">其他参考</h4>
                                                            <div className="grid grid-cols-4 gap-2">
                                                                {otherImages.map((img, idx) => (
                                                                    <div key={`other-${idx}`} className="space-y-1">
                                                                        <div className="border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow">
                                                                            <div className="aspect-square relative bg-muted/20">
                                                                                <Image
                                                                                    src={img.data}
                                                                                    alt={img.label}
                                                                                    fill
                                                                                    className="object-contain p-1"
                                                                                    unoptimized
                                                                                />
                                                                            </div>
                                                                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                                                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                                                                    {img.label}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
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

// ReferencePanel deleted
// VideoInputsPanel deleted
