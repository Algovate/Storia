
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/Button";
import { Copy, Terminal, Image as ImageIcon, FileJson } from "lucide-react";
import { useState } from "react";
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
}

export function DryRunDialog({
    open,
    onOpenChange,
    data,
    isLoading
}: DryRunDialogProps) {
    const { success } = useToast();

    if (!data && !isLoading) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="max-w-4xl lg:max-w-[95vw] w-full">
            <DialogContent className="h-[85vh] flex flex-col p-6 gap-0">
                <DialogHeader className="mb-4 shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                        <Terminal className="w-5 h-5 text-emerald-500" />
                        生成预演 (Dry Run)
                    </DialogTitle>
                    <p className="text-sm text-muted-foreground">
                        查看发送给 AI 模型的具体提示词和配置。
                    </p>
                </DialogHeader>

                {isLoading ? (
                    <div className="flex-1 flex items-center justify-center">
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
                    <div className="flex-1 overflow-hidden">
                        {/* Mobile View (< lg) */}
                        <div className="lg:hidden h-full">
                            <Tabs defaultValue="prompt" className="h-full flex flex-col">
                                <TabsList className="grid w-full grid-cols-3 mb-4">
                                    <TabsTrigger value="prompt">提示词</TabsTrigger>
                                    <TabsTrigger value="references">
                                        参考图
                                        {(data.referenceImages?.length || data.inputs) && (
                                            <span className="ml-1.5 bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded-full">
                                                {(data.referenceImages?.length || 0) + (Object.keys(data.inputs || {}).length ? 1 : 0)}
                                            </span>
                                        )}
                                    </TabsTrigger>
                                    <TabsTrigger value="json">配置</TabsTrigger>
                                </TabsList>
                                <div className="flex-1 overflow-hidden border rounded-md bg-muted/30">
                                    <TabsContent value="prompt" className="h-full m-0"><PromptPanel data={data} /></TabsContent>
                                    <TabsContent value="references" className="h-full m-0"><ReferencePanel data={data} /></TabsContent>
                                    <TabsContent value="json" className="h-full m-0"><JsonPanel data={data} /></TabsContent>
                                </div>
                            </Tabs>
                        </div>

                        {/* Desktop View (>= lg) */}
                        <div className="hidden lg:grid grid-cols-2 gap-6 h-full">
                            {/* Left Panel: Prompt (Static) */}
                            <div className="flex flex-col h-full overflow-hidden border rounded-md bg-muted/30">
                                <div className="p-3 border-b bg-muted/50 font-medium text-sm flex items-center gap-2">
                                    <Terminal className="w-4 h-4" />
                                    提示词与参数
                                </div>
                                <PromptPanel data={data} />
                            </div>

                            {/* Right Panel: Tabs (Refs / JSON) */}
                            <div className="flex flex-col h-full overflow-hidden">
                                <Tabs defaultValue="references" className="flex-1 flex flex-col">
                                    <TabsList className="grid w-full grid-cols-2 mb-0">
                                        <TabsTrigger value="references" className="flex items-center gap-2">
                                            <ImageIcon className="w-4 h-4" />
                                            参考资产与输入
                                            {(data.referenceImages?.length || data.inputs) && (
                                                <span className="bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded-full">
                                                    {(data.referenceImages?.length || 0) + (Object.keys(data.inputs || {}).length ? 1 : 0)}
                                                </span>
                                            )}
                                        </TabsTrigger>
                                        <TabsTrigger value="json" className="flex items-center gap-2">
                                            <FileJson className="w-4 h-4" />
                                            完整配置 (JSON)
                                        </TabsTrigger>
                                    </TabsList>
                                    <div className="flex-1 overflow-hidden border border-t-0 rounded-b-md bg-muted/30">
                                        <TabsContent value="references" className="h-full m-0"><ReferencePanel data={data} /></TabsContent>
                                        <TabsContent value="json" className="h-full m-0"><JsonPanel data={data} /></TabsContent>
                                    </div>
                                </Tabs>
                            </div>
                        </div>
                    </div>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}

function PromptPanel({ data }: { data: DryRunResult }) {
    const { success } = useToast();
    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        success("提示词已复制到剪贴板");
    };

    return (
        <ScrollArea className="h-full p-4">
            <div className="space-y-6">
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            正向提示词 (Positive Prompt)
                        </label>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(data.prompt)}>
                            <Copy className="w-3 h-3" />
                        </Button>
                    </div>
                    <div className="p-3 bg-muted/50 rounded-md border text-sm font-mono whitespace-pre-wrap leading-relaxed">
                        {data.prompt}
                    </div>
                </div>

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
                        <div className="p-3 bg-muted/30 rounded-md border text-xs font-mono text-muted-foreground whitespace-pre-wrap leading-relaxed max-h-64 overflow-auto">
                            {data.systemPrompt}
                        </div>
                        <p className="text-xs text-muted-foreground italic">
                            用于AI生成最终提示词的系统提示词（用于复现）
                        </p>
                    </div>
                )}

                {(data.negativePrompt || data.shotSpec) && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                                反向提示词 / 限制 (Negative)
                            </label>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-md border text-sm font-mono text-muted-foreground whitespace-pre-wrap">
                            {data.negativePrompt || (data.shotSpec as any)?.inputs?.negativePrompt || "N/A"}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                    <div>
                        <label className="text-xs text-muted-foreground block mb-1">目标模型 (Model)</label>
                        <code className="text-xs bg-muted px-2 py-1 rounded">{data.model || "N/A"}</code>
                    </div>
                    <div>
                        <label className="text-xs text-muted-foreground block mb-1">宽高比 (Ratio)</label>
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                            {data.aspectRatio || (data.shotSpec as any)?.parameters?.aspectRatio || "N/A"}
                        </code>
                    </div>
                </div>
            </div>
        </ScrollArea>
    );
}

function ReferencePanel({ data }: { data: DryRunResult }) {
    return (
        <ScrollArea className="h-full p-4">
            {!data.referenceImages?.length && !data.inputs ? (
                <div className="text-center py-20 text-muted-foreground text-sm">
                    本次生成未使用明确的参考资产。
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Image Gen References */}
                    {data.referenceImages && data.referenceImages.length > 0 && (
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            {data.referenceImages.map((img, i) => (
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
                                    </div>
                                    <div className="p-2 border-t">
                                        <p className="text-xs font-medium truncate">{img.label || '参考图'}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Video Gen Inputs */}
                    {data.inputs && (
                        <div className="space-y-4">
                            <h4 className="text-sm font-semibold">视频输入 (Video Inputs)</h4>
                            <div className="grid grid-cols-1 gap-2">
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
