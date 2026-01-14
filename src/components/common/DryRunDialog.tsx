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
import { Loader2 } from "lucide-react";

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
        onRun({
            ...data,
            prompt: editedPrompt,
            referenceImages: editedReferences
        });
        onOpenChange(false);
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
                                                disabled={!data.systemPrompt}
                                                className={cn(
                                                    "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                                                    activeTab === "system" ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                                )}
                                            >
                                                系统提示词 (System)
                                            </button>
                                        </div>
                                    </div>

                                    {activeTab === "positive" && (
                                        <div className="flex-1 min-h-0 mt-0 p-3 pt-0 flex flex-col relative group h-full">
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

                            {/* RIGHT PANEL: RESOURCES (Stacked) */}
                            <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
                                <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                                    <ImageIcon className="w-4 h-4 text-muted-foreground" />
                                    <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                                        参考资产 (可调整)
                                    </h3>
                                </div>

                                <ScrollArea className="flex-1">
                                    <div className="flex flex-col p-4 gap-6">
                                        {/* Reference Images Grid */}
                                        <ReferencePanel
                                            data={data}
                                            inputRefs={editedReferences}
                                            onRefsChange={setEditedReferences}
                                            editable={true}
                                        />

                                        {/* Video Inputs (if any) */}
                                        {data.inputs && (
                                            <>
                                                <div className="h-px bg-border/50" />
                                                <VideoInputsPanel inputs={data.inputs} />
                                            </>
                                        )}

                                        {!data.inputs && editedReferences.length === 0 && (
                                            <div className="text-center py-20 text-muted-foreground text-sm opacity-50 font-mono">
                                                NO ASSETS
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
                                    <span className="opacity-70">Model:</span>
                                    <code className="font-mono font-medium">{data.model || "N/A"}</code>
                                </div>
                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-full">
                                    <ImageIcon className="w-3.5 h-3.5" />
                                    <span className="opacity-70">Ratio:</span>
                                    <code className="font-mono font-medium">
                                        {data.aspectRatio || (data.shotSpec as any)?.parameters?.aspectRatio || "N/A"}
                                    </code>
                                </div>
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

function ReferencePanel({
    data,
    inputRefs,
    onRefsChange,
    editable = false
}: {
    data: DryRunResult;
    inputRefs?: Array<{ data: string; mimeType?: string; label?: string }>;
    onRefsChange?: (refs: Array<{ data: string; mimeType?: string; label?: string }>) => void;
    editable?: boolean;
}) {
    // Determine which refs to show: editable state refs or static data refs
    const refsToShow = (editable && inputRefs) ? inputRefs : (data.referenceImages || []);

    // We need a hidden file input to handle replacements
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [replacingIndex, setReplacingIndex] = useState<number | null>(null);

    const handleReplaceClick = (index: number) => {
        setReplacingIndex(index);
        if (fileInputRef.current) {
            fileInputRef.current.value = ''; // Reset
            fileInputRef.current.click();
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || replacingIndex === null || !onRefsChange || !inputRefs) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            const result = ev.target?.result as string;
            // Extract base64
            const base64Data = result.split(',')[1];
            if (base64Data) {
                const newRefs = [...inputRefs];
                newRefs[replacingIndex] = {
                    ...newRefs[replacingIndex],
                    data: base64Data,
                    mimeType: file.type || "image/png",
                };
                onRefsChange(newRefs);
            }
            setReplacingIndex(null);
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="w-full">
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileChange}
            />

            {!refsToShow.length ? (
                // Only show empty state if passed explicitly (handled by parent usually, but good fallback)
                null
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                    {refsToShow.map((img, i) => (
                        <div key={i} className="group relative border rounded-xl overflow-hidden bg-muted/20 shadow-sm hover:shadow-md transition-all">
                            <div className="aspect-[3/4] relative">
                                <Image
                                    src={
                                        img.data.startsWith('http') || img.data.startsWith('/') || img.data.startsWith('blob:')
                                            ? img.data
                                            : `data:${img.mimeType || 'image/png'};base64,${img.data}`
                                    }
                                    alt={img.label || `Ref ${i}`}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                />
                                {editable && onRefsChange && (
                                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            className="h-8 text-xs font-medium shadow-lg hover:bg-white"
                                            onClick={() => handleReplaceClick(i)}
                                        >
                                            替换图片
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <div className="p-2 border-t bg-muted/50 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                                <p className="text-[10px] font-mono font-medium text-foreground/70 tracking-wider truncate text-center">
                                    {img.label || `ref_${i}`}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function VideoInputsPanel({ inputs }: { inputs: Record<string, unknown> }) {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4">
                {Object.entries(inputs).map(([key, value]) => {
                    const isImageField = (key.toLowerCase().includes('image') || key.toLowerCase().includes('url')) &&
                        typeof value === 'string' &&
                        (value.startsWith('/') || value.startsWith('http') || value.startsWith('blob:'));

                    if (isImageField && typeof value === 'string') {
                        return (
                            <div key={key} className="space-y-2 border rounded-lg p-3 bg-muted/5">
                                <div className="flex items-center gap-2">
                                    <Video className="w-4 h-4 text-blue-500" />
                                    <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{key}</span>
                                </div>
                                <div className="relative aspect-video w-full rounded-md overflow-hidden border shadow-sm bg-black/5">
                                    <Image
                                        src={value}
                                        alt={key}
                                        fill
                                        className="object-contain"
                                        unoptimized
                                    />
                                </div>
                                <div className="text-[10px] text-muted-foreground font-mono bg-background border rounded px-2 py-1 truncate">
                                    {value}
                                </div>
                            </div>
                        );
                    }

                    return (
                        <div key={key} className="flex flex-col border rounded-lg p-3 bg-muted/5 gap-1.5">
                            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{key}</span>
                            {typeof value === 'string' && (value.startsWith('http') || value.length > 100) ? (
                                <div className="text-xs font-mono text-blue-600 break-all">{value}</div>
                            ) : (
                                <pre className="text-xs font-mono bg-background border rounded p-2 overflow-x-auto">
                                    {JSON.stringify(value, null, 2)}
                                </pre>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
