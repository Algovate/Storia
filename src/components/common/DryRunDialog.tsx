
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/Button";
import { Copy, Terminal, Image as ImageIcon, FileJson, Wand2 } from "lucide-react";
import { Textarea } from "@/components/ui/Textarea";
import { Loader2 } from "lucide-react";

import { useState, useRef, useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import Image from "next/image";

interface DryRunResult {
    panelId?: string;
    prompt: string;
    negativePrompt?: string; // Some apis might return this
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>;
    model: string;
    aspectRatio?: string;
    styleContext?: Record<string, unknown>;
    shotSpec?: Record<string, unknown>; // For Video
    inputs?: Record<string, unknown>; // For Video
    systemPrompt?: string; // System prompt used for AI generation (for reproducibility)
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
    const [activeTab, setActiveTab] = useState("prompt");

    // Initialize state when data loads or dialog opens


    useEffect(() => {
        if (open && data) {
            setEditedPrompt(data.prompt);
            setEditedReferences(data.referenceImages || []);
        } else if (!open) {
            // Optional: reset on close, though strictly not necessary if we reset on open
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
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-4xl lg:max-w-[95vw] w-full">
            <DialogContent className="max-h-[90vh] flex flex-col p-6 gap-0">
                <DialogHeader className="mb-4 shrink-0 flex flex-row items-center justify-between">
                    <div>
                        <DialogTitle className="flex items-center gap-2">
                            <Terminal className="w-5 h-5 text-emerald-500" />
                            生成预演 (Dry Run)
                        </DialogTitle>
                        <p className="text-sm text-muted-foreground">
                            查看并调整发送给 AI 模型的具体提示词和配置。
                        </p>
                    </div>
                </DialogHeader>

                {isLoading ? (
                    <div className="flex-1 min-h-[200px] flex items-center justify-center">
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
                        <div className="flex-1 overflow-hidden flex flex-col gap-4 min-h-0">
                            {/* Content Area */}
                            <div className="flex-1 overflow-hidden flex flex-col lg:grid lg:grid-cols-2 lg:gap-6 min-h-0">
                                {/* Left Panel: Prompt */}
                                <div className="flex flex-col h-full overflow-hidden border rounded-md bg-muted/30">
                                    <div className="p-3 border-b bg-muted/50 font-medium text-sm flex items-center gap-2 justify-between">
                                        <div className="flex items-center gap-2">
                                            <Terminal className="w-4 h-4" />
                                            提示词与参数 (可编辑)
                                        </div>
                                    </div>
                                    <PromptPanel
                                        data={data}
                                        value={editedPrompt}
                                        onChange={setEditedPrompt}
                                        editable={true}
                                    />
                                </div>

                                {/* Right Panel: References */}
                                <div className="flex flex-col h-full overflow-hidden border rounded-md bg-muted/30">
                                    <div className="p-3 border-b bg-muted/50 font-medium text-sm flex items-center gap-2">
                                        <ImageIcon className="w-4 h-4" />
                                        参考资产 (可调整)
                                    </div>
                                    <ReferencePanel
                                        data={data}
                                        inputRefs={editedReferences}
                                        onRefsChange={setEditedReferences}
                                        editable={true}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="mt-4 pt-4 border-t flex items-center justify-between gap-4 shrink-0">
                            <div className="flex items-center gap-4 text-xs text-muted-foreground overflow-hidden">
                                <div className="flex items-center gap-2 bg-muted/50 px-2 py-1 rounded shrink-0">
                                    <span className="opacity-70">目标模型</span>
                                    <code className="font-mono">{data.model || "N/A"}</code>
                                </div>
                                <div className="flex items-center gap-2 bg-muted/50 px-2 py-1 rounded shrink-0">
                                    <span className="opacity-70">宽高比</span>
                                    <code className="font-mono">
                                        {data.aspectRatio || (data.shotSpec as any)?.parameters?.aspectRatio || "N/A"}
                                    </code>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <Button variant="outline" onClick={() => onOpenChange(false)}>
                                    取消
                                </Button>
                                {onRun && (
                                    <Button onClick={handleRunClick} className="gap-2">
                                        <Wand2 className="w-4 h-4" />
                                        使用此配置生成 (Run)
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

function PromptPanel({
    data,
    value,
    onChange,
    editable = false
}: {
    data: DryRunResult;
    value?: string;
    onChange?: (val: string) => void;
    editable?: boolean;
}) {
    const { success } = useToast();
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        success("提示词已复制到剪贴板");
    };

    const displayPrompt = editable && value !== undefined ? value : data.prompt;

    return (
        <div className="h-full flex flex-col p-4 gap-4 overflow-hidden">
            {/* Prompt Section - Grows to fill space */}
            <div className="flex-1 flex flex-col min-h-[200px] gap-2">
                <div className="flex items-center justify-between shrink-0">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                        正向提示词 (Positive Prompt)
                    </label>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(displayPrompt)}>
                        <Copy className="w-3 h-3" />
                    </Button>
                </div>
                {editable && onChange ? (
                    <Textarea
                        value={displayPrompt}
                        onChange={(e) => onChange(e.target.value)}
                        className="flex-1 font-mono text-sm leading-relaxed resize-none p-3"
                        placeholder="在此编辑提示词..."
                    />
                ) : (
                    <div className="flex-1 p-3 bg-muted/50 rounded-md border text-sm font-mono whitespace-pre-wrap leading-relaxed overflow-y-auto custom-scrollbar">
                        {displayPrompt}
                    </div>
                )}
            </div>

            {/* Bottom Section - Fixed height / shrinkable */}
            <div className="shrink-0 space-y-4">
                {(data.systemPrompt) && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                系统提示词 (System Prompt)
                            </label>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(data.systemPrompt || '')}>
                                <Copy className="w-3 h-3" />
                            </Button>
                        </div>
                        <div className="p-3 bg-muted/30 rounded-md border text-xs font-mono text-muted-foreground whitespace-pre-wrap leading-relaxed max-h-32 overflow-y-auto custom-scrollbar">
                            {data.systemPrompt}
                        </div>
                    </div>
                )}
            </div>
        </div>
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
                    // Keep original label or update? Let's keep label but maybe append (modified) if we tracked that
                    // For now, simpler to just update data
                };
                onRefsChange(newRefs);
            }
            setReplacingIndex(null);
        };
        reader.readAsDataURL(file);
    };

    return (
        <ScrollArea className="h-full p-4">
            <div className="space-y-6">
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileChange}
                />

                {!refsToShow.length && !data.inputs ? (
                    <div className="text-center py-10 text-muted-foreground text-sm">
                        本次生成未使用明确的参考资产。
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Image Gen References */}
                        {refsToShow.length > 0 && (
                            <div className="grid grid-cols-3 gap-3">
                                {refsToShow.map((img, i) => (
                                    <div key={i} className="group relative border rounded-lg overflow-hidden bg-background">
                                        <div className="aspect-[3/4] relative">
                                            {/* Handle base64, url, or relative path */}
                                            <Image
                                                src={
                                                    img.data.startsWith('http') || img.data.startsWith('/') || img.data.startsWith('blob:')
                                                        ? img.data
                                                        : `data:${img.mimeType || 'image/png'};base64,${img.data}`
                                                }
                                                alt={img.label || `Ref ${i}`}
                                                fill
                                                className="object-cover"
                                                unoptimized // Bypass Next.js optimization to avoid domain config issues
                                            />
                                            {editable && onRefsChange && (
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        className="h-8 text-xs"
                                                        onClick={() => handleReplaceClick(i)}
                                                    >
                                                        替换
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                        <div className="p-2 border-t bg-muted/30">
                                            <p className="text-xs font-medium truncate" title={img.label || '参考图'}>
                                                {img.label || '参考图'}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Video Inputs (ReadOnly for now as structure is complex) */}
                        {data.inputs && (
                            <div className="space-y-4">
                                <h4 className="text-sm font-semibold">视频输入 (Video Inputs)</h4>
                                <div className="grid grid-cols-1 gap-2">
                                    {/* ... keeping existing video input render logic ... */}
                                    {Object.entries(data.inputs).map(([key, value]) => {
                                        const isImageField = (key.toLowerCase().includes('image') || key.toLowerCase().includes('url')) &&
                                            typeof value === 'string' &&
                                            (value.startsWith('/') || value.startsWith('http') || value.startsWith('blob:'));

                                        if (isImageField && typeof value === 'string') {
                                            return (
                                                <div key={key} className="flex flex-col text-xs border rounded p-2 gap-2">
                                                    <span className="font-semibold text-muted-foreground capitalize">{key}</span>
                                                    <div className="relative aspect-video w-full max-w-[200px] rounded-md overflow-hidden border bg-muted">
                                                        <Image
                                                            src={value}
                                                            alt={key}
                                                            fill
                                                            className="object-cover"
                                                            unoptimized
                                                        />
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground break-all bg-muted/30 p-1 rounded">
                                                        {value}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        return (
                                            <div key={key} className="flex flex-col text-xs border rounded p-2">
                                                <span className="font-semibold mb-1 text-muted-foreground capitalize">{key}</span>
                                                {typeof value === 'string' && (value.startsWith('http') || value.length > 100) ? (
                                                    <div className="truncate text-blue-500 break-all">{value}</div>
                                                ) : (
                                                    <pre className="whitespace-pre-wrap">{JSON.stringify(value, null, 2)}</pre>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </ScrollArea>
    );
}

function JsonPanel({ data }: { data: DryRunResult }) {
    const { success } = useToast();
    return (
        <ScrollArea className="h-full p-4">
            <div className="relative">
                <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 z-10"
                    onClick={() => {
                        navigator.clipboard.writeText(JSON.stringify(data, null, 2));
                        success("JSON 已复制到剪贴板");
                    }}
                >
                    <Copy className="w-3 h-3" />
                </Button>
                <pre className="text-xs font-mono language-json whitespace-pre-wrap leading-none">
                    {JSON.stringify(data, null, 2)}
                </pre>
            </div>
        </ScrollArea>
    );
}
