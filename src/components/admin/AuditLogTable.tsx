"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Eye, Copy, Check, AlertCircle, Clock, Database, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { cn } from "@/lib/utils";

interface AuditLog {
    id: string;
    episodeId: string;
    episode?: { name: string };
    panelId?: string | null;
    panel?: { order: number } | null;
    type: string;
    action: string;
    input: string | object | null;
    output: string | object | null;
    metadata: string | object | null;
    createdAt: string | Date;
}

interface AuditLogTableProps {
    logs: AuditLog[];
}

export function AuditLogTable({ logs }: AuditLogTableProps) {
    const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

    return (
        <>
            <div className="rounded-md border bg-card">
                <table className="w-full text-sm text-left">
                    <thead className="bg-muted/40 text-muted-foreground font-medium text-xs uppercase tracking-wider">
                        <tr>
                            <th className="h-9 px-4 align-middle w-[160px]">Time</th>
                            <th className="h-9 px-4 align-middle w-[100px]">Duration</th>
                            <th className="h-9 px-4 align-middle w-[180px]">Model</th>
                            <th className="h-9 px-4 align-middle w-[140px]">Type</th>
                            <th className="h-9 px-4 align-middle">Action</th>
                            <th className="h-9 px-4 align-middle w-[80px]">Panel</th>
                            <th className="h-9 px-4 align-middle hidden md:table-cell">Episode</th>
                            <th className="h-9 px-4 align-middle text-right w-[80px]"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                        {logs.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="p-8 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <Database className="h-8 w-8 opacity-20" />
                                        <p>No audit logs found matching criteria.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            logs.map((log) => (
                                <tr
                                    key={log.id}
                                    className={cn(
                                        "hover:bg-muted/50 transition-colors cursor-pointer group",
                                        selectedLog?.id === log.id && "bg-muted/80"
                                    )}
                                    onClick={() => setSelectedLog(log)}
                                >
                                    <td className="p-2 px-4 align-middle text-muted-foreground whitespace-nowrap font-mono text-xs">
                                        {format(new Date(log.createdAt), "MM-dd HH:mm:ss")}
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        <DurationBadge metadata={log.metadata} />
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        <ModelBadge metadata={log.metadata} />
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        <TypeBadge type={log.type} />
                                    </td>
                                    <td className="p-2 px-4 align-middle font-medium text-sm">
                                        {log.action}
                                    </td>
                                    <td className="p-2 px-4 align-middle">
                                        {log.panel?.order !== undefined ? (
                                            <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0 h-5 bg-slate-50 dark:bg-slate-950/20">#{log.panel.order + 1}</Badge>
                                        ) : (
                                            <span className="text-muted-foreground text-xs opacity-50">-</span>
                                        )}
                                    </td>
                                    <td className="p-2 px-4 align-middle text-muted-foreground text-xs hidden md:table-cell max-w-[200px] truncate">
                                        {log.episode?.name || log.episodeId.slice(0, 8)}
                                    </td>
                                    <td className="p-2 px-4 align-middle text-right">
                                        <ChevronRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-muted-foreground transition-colors ml-auto" />
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <Sheet open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
                <SheetContent className="w-full sm:max-w-xl md:max-w-2xl p-0 flex flex-col gap-0 bg-background" side="right">
                    {selectedLog && <LogDetailsPanel log={selectedLog} onClose={() => setSelectedLog(null)} />}
                </SheetContent>
            </Sheet>
        </>
    );
}

// ---------------------------------------------------------------------------
// Sub-Components
// ---------------------------------------------------------------------------

function LogDetailsPanel({ log, onClose }: { log: AuditLog; onClose: () => void }) {
    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        // Using confirm dialog or just console if toast not available, but assuming typical setup
        console.log(`Copied ${label}`);
    };

    return (
        <div className="flex flex-col h-full">
            <SheetHeader className="p-6 border-b shrink-0">
                <div className="flex items-center gap-2 mb-2">
                    <TypeBadge type={log.type} />
                    <span className="text-xs text-muted-foreground font-mono">{log.id}</span>
                </div>
                <SheetTitle className="text-xl flex items-center gap-2">
                    <Badge variant="outline" className="text-xs font-mono px-2 py-1">{log.action}</Badge>
                    <DurationBadge metadata={log.metadata} className="ml-auto text-sm px-2 py-0.5" />
                </SheetTitle>
                <SheetDescription className="flex items-center gap-4 text-xs mt-2">
                    <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(log.createdAt).toLocaleString()}
                    </span>
                    <span className="flex items-center gap-1">
                        <Database className="h-3.5 w-3.5" />
                        {log.episode?.name || "Unknown Episode"}
                    </span>
                </SheetDescription>
            </SheetHeader>

            <ScrollArea className="flex-1">
                <div className="p-6 space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 bg-muted/40 rounded border">
                            <label className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 block">Model</label>
                            <div className="font-mono text-sm">{formatModel(log.metadata)}</div>
                        </div>
                        <div className="p-3 bg-muted/40 rounded border">
                            <label className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 block">Execution Time</label>
                            <div className="font-mono text-sm">{Number(safeParse(log.metadata)?.durationMs || 0).toLocaleString()} ms</div>
                        </div>
                    </div>

                    <Tabs defaultValue="metadata" className="w-full">
                        <TabsList className="w-full justify-start h-9 p-0 bg-transparent border-b rounded-none mb-4">
                            <TabsTrigger value="metadata" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4">Metadata</TabsTrigger>
                            <TabsTrigger value="input" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4">Input Prompt</TabsTrigger>
                            <TabsTrigger value="output" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4">Output / Result</TabsTrigger>
                        </TabsList>

                        <TabsContent value="metadata" className="mt-0">
                            <JsonViewer data={log.metadata} title="Metadata" onCopy={() => copyToClipboard(JSON.stringify(log.metadata, null, 2), "Metadata")} />
                        </TabsContent>
                        <TabsContent value="input" className="mt-0">
                            <JsonViewer data={log.input} title="Input Parameters" onCopy={() => copyToClipboard(JSON.stringify(log.input, null, 2), "Input")} />
                        </TabsContent>
                        <TabsContent value="output" className="mt-0">
                            <JsonViewer data={log.output} title="Execution Result" onCopy={() => copyToClipboard(JSON.stringify(log.output, null, 2), "Output")} />
                        </TabsContent>
                    </Tabs>
                </div>
            </ScrollArea>

            <div className="p-4 border-t bg-muted/20 shrink-0 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
            </div>
        </div>
    );
}

function JsonViewer({ data, title, onCopy }: { data: any, title?: string, onCopy?: () => void }) {
    const jsonString = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    // Try to prettify if it was a string
    let displayString = jsonString;
    try {
        if (typeof data === 'string') {
            displayString = JSON.stringify(JSON.parse(data), null, 2);
        }
    } catch { }

    if (!data) return (
        <div className="p-8 text-center border-2 border-dashed rounded-lg text-muted-foreground text-sm">
            No data available
        </div>
    );

    // Check if this is output data that might contain media URLs
    const mediaUrls = extractMediaUrls(data);

    return (
        <div className="space-y-4">
            {/* Show media preview if URLs are detected */}
            {mediaUrls.length > 0 && (
                <div className="space-y-3">
                    <label className="text-sm font-semibold block">Generated Media</label>
                    <div className="grid gap-3">
                        {mediaUrls.map((url, idx) => (
                            <MediaPreview key={idx} url={url} />
                        ))}
                    </div>
                </div>
            )}

            {/* Show JSON data */}
            <div className="relative group">
                {onCopy && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity bg-background/50 hover:bg-background z-10"
                        onClick={onCopy}
                    >
                        <Copy className="h-3 w-3" />
                    </Button>
                )}
                <pre className="bg-slate-950 text-slate-50 p-4 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap max-h-[500px] border shadow-inner">
                    {displayString}
                </pre>
            </div>
        </div>
    );
}

// Helper function to extract media URLs from various output formats
function extractMediaUrls(data: any): string[] {
    const urls: string[] = [];

    if (!data) return urls;

    // Parse string data to object if needed
    let parsedData = data;
    if (typeof data === 'string') {
        try {
            parsedData = JSON.parse(data);
        } catch {
            // If it's a plain URL string
            if (isMediaUrl(data)) {
                urls.push(data);
            }
            return urls;
        }
    }

    // Recursive function to find URLs in nested objects
    const findUrls = (obj: any) => {
        if (typeof obj === 'string' && isMediaUrl(obj)) {
            urls.push(obj);
        } else if (Array.isArray(obj)) {
            obj.forEach(item => findUrls(item));
        } else if (obj && typeof obj === 'object') {
            // Common field names that contain media URLs
            const mediaFields = ['url', 'imageUrl', 'videoUrl', 'audioUrl', 'resultUrl', 'outputUrl', 'fileUrl', 'path', 'src'];

            Object.keys(obj).forEach(key => {
                if (mediaFields.includes(key) && typeof obj[key] === 'string' && isMediaUrl(obj[key])) {
                    urls.push(obj[key]);
                } else {
                    findUrls(obj[key]);
                }
            });
        }
    };

    findUrls(parsedData);
    return [...new Set(urls)]; // Remove duplicates
}

function isMediaUrl(str: string): boolean {
    if (!str || typeof str !== 'string') return false;

    // Check for common media extensions and patterns
    const mediaPatterns = [
        /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/i,
        /\.(mp4|webm|mov|avi|mkv)(\?.*)?$/i,
        /\.(mp3|wav|ogg|m4a|flac)(\?.*)?$/i,
        /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp|svg|bmp|mp4|webm|mov|avi|mkv|mp3|wav|ogg|m4a|flac)/i,
        /\/generated_videos\//,
        /\/audio\//,
        /\/images\//,
    ];

    return mediaPatterns.some(pattern => pattern.test(str));
}

function MediaPreview({ url }: { url: string }) {
    const getMediaType = (url: string): 'image' | 'video' | 'audio' | 'unknown' => {
        if (/\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/i.test(url)) return 'image';
        if (/\.(mp4|webm|mov|avi|mkv)(\?.*)?$/i.test(url)) return 'video';
        if (/\.(mp3|wav|ogg|m4a|flac)(\?.*)?$/i.test(url)) return 'audio';
        if (/\/generated_videos\//.test(url)) return 'video';
        if (/\/audio\//.test(url)) return 'audio';
        return 'unknown';
    };

    const mediaType = getMediaType(url);
    const copyUrl = () => {
        navigator.clipboard.writeText(url);
    };

    return (
        <div className="border rounded-lg overflow-hidden bg-muted/20">
            <div className="p-2 bg-muted/40 border-b flex items-center justify-between">
                <span className="text-xs font-mono text-muted-foreground truncate flex-1">{url.split('/').pop()}</span>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={copyUrl}
                >
                    <Copy className="h-3 w-3" />
                </Button>
            </div>

            <div className="p-4 bg-background">
                {mediaType === 'image' && (
                    <div className="flex justify-center">
                        <img
                            src={url}
                            alt="Generated content"
                            className="max-w-full h-auto max-h-[400px] rounded border shadow-sm"
                            onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.style.display = 'none';
                                const parent = target.parentElement;
                                if (parent) {
                                    parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center">Failed to load image</div>';
                                }
                            }}
                        />
                    </div>
                )}

                {mediaType === 'video' && (
                    <video
                        src={url}
                        controls
                        className="w-full max-h-[400px] rounded border shadow-sm"
                        onError={(e) => {
                            const target = e.target as HTMLVideoElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent) {
                                parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center">Failed to load video</div>';
                            }
                        }}
                    >
                        Your browser does not support the video tag.
                    </video>
                )}

                {mediaType === 'audio' && (
                    <audio
                        src={url}
                        controls
                        className="w-full"
                        onError={(e) => {
                            const target = e.target as HTMLAudioElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent) {
                                parent.innerHTML = '<div class="text-sm text-destructive p-4 text-center">Failed to load audio</div>';
                            }
                        }}
                    >
                        Your browser does not support the audio tag.
                    </audio>
                )}

                {mediaType === 'unknown' && (
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline font-mono break-all block"
                    >
                        {url}
                    </a>
                )}
            </div>
        </div>
    );
}


// ---------------------------------------------------------------------------
// Badges & Formatters
// ---------------------------------------------------------------------------

function TypeBadge({ type }: { type: string }) {
    const formatted = type.replace("_director", "").toUpperCase();
    const variant = "outline";
    let className = "border-muted-foreground text-muted-foreground";

    if (type.includes("video")) className = "border-blue-500/30 text-blue-600 bg-blue-50 dark:bg-blue-950/20";
    if (type.includes("audio")) className = "border-purple-500/30 text-purple-600 bg-purple-50 dark:bg-purple-950/20";
    if (type.includes("voice")) className = "border-pink-500/30 text-pink-600 bg-pink-50 dark:bg-pink-950/20";
    if (type.includes("image")) className = "border-green-500/30 text-green-600 bg-green-50 dark:bg-green-950/20";
    if (type.includes("story")) className = "border-amber-500/30 text-amber-600 bg-amber-50 dark:bg-amber-950/20";

    return (
        <Badge variant="outline" className={cn("text-[10px] font-bold px-1.5 py-0 h-5", className)}>
            {formatted}
        </Badge>
    );
}

function DurationBadge({ metadata, className }: { metadata: any, className?: string }) {
    const meta = safeParse(metadata);
    if (!meta || typeof meta.durationMs !== "number") return <span className="text-muted-foreground text-xs">-</span>;

    const ms = meta.durationMs;
    const seconds = (ms / 1000).toFixed(1) + "s";
    let colorClass = "text-muted-foreground bg-muted";

    if (ms > 30000) colorClass = "text-red-600 bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900"; // Slow > 30s
    else if (ms > 10000) colorClass = "text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900"; // Medium > 10s
    else colorClass = "text-green-600 bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900"; // Fast

    return (
        <Badge variant="outline" className={cn("font-mono text-[10px] px-1.5 h-5", colorClass, className)}>
            {seconds}
        </Badge>
    );
}

function ModelBadge({ metadata }: { metadata: any }) {
    const model = formatModel(metadata);
    if (model === "-") return <span className="text-muted-foreground text-xs opacity-50">-</span>;

    return (
        <div className="font-mono text-[10px] text-foreground/80 truncate max-w-[150px]" title={model}>
            {model}
        </div>
    );
}

// Helpers
function safeParse(data: any) {
    if (!data) return null;
    if (typeof data === "object") return data;
    try {
        return JSON.parse(data);
    } catch {
        return null;
    }
}

function formatModel(metadata: any) {
    const meta = safeParse(metadata);
    return meta?.model || "-";
}
