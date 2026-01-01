import { useState, useRef } from "react";
import Image from "next/image";
import { Slider, Separator, Accordion, AccordionItem, AccordionTrigger, AccordionContent, Switch } from "@/components/ui";
import { Video as VideoIcon, Clock, Wand2, Layers, Upload, X, Loader2, ArrowRight, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Panel } from "@/types/project";

interface VideoConfig {
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    enableModelAudio?: boolean;
}

interface VideoTabProps {
    panel: Panel;
    videoConfig?: VideoConfig;
    videoModel?: string | null;
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
    onSmartVideoAdjust?: (scope?: "audio" | "video" | "all") => Promise<void>;
    isAnalyzingVideo?: boolean;
    onStartFrameChange?: (url: string | null) => void;
    onEndFrameChange?: (url: string | null) => void; // New prop for end frame
    endFrameUrl?: string | null; // New prop for end frame
    onGenerateEndFrame?: () => void;
    isGeneratingEndFrame?: boolean;
    onInsertPanel?: (imageUrl: string) => void;
    onPreviewImageChange?: (url: string | null) => void;
}

const CAMERA_MOTIONS = [
    { value: "static", label: "静止", icon: "□" },
    { value: "zoom_in", label: "推进", icon: "⊕" },
    { value: "zoom_out", label: "拉远", icon: "⊖" },
    { value: "pan_left", label: "左移", icon: "←" },
    { value: "pan_right", label: "右移", icon: "→" },
    { value: "shake", label: "震动", icon: "≋" },
];

const TRANSITIONS_CONFIG = [
    { value: "cut", label: "直切" },
    { value: "fade", label: "淡入" },
    { value: "dissolve", label: "溶解" },
    { value: "wipe", label: "划变" },
];

export function VideoTab({
    panel,
    videoConfig,
    videoModel,
    onVideoConfigChange,
    onSmartVideoAdjust,
    isAnalyzingVideo = false,
    onStartFrameChange,
    onEndFrameChange,
    endFrameUrl,
    onGenerateEndFrame,
    isGeneratingEndFrame,
    onInsertPanel,
    onPreviewImageChange,
}: VideoTabProps) {
    const hasImage = !!panel.imageUrl;
    const startFileInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isUploadingStart, setIsUploadingStart] = useState(false);

    const uploadImage = async (
        e: React.ChangeEvent<HTMLInputElement>,
        setUploading: React.Dispatch<React.SetStateAction<boolean>>,
        inputRef: React.RefObject<HTMLInputElement | null>,
        onSuccess?: (url: string) => void,
        label: string = "image"
    ) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(`/api/upload`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) throw new Error("Upload failed");

            const data = await res.json();
            if (data.url && onSuccess) onSuccess(data.url);
        } catch (error) {
            console.error(`Failed to upload ${label}:`, error);
        } finally {
            setUploading(false);
            if (inputRef.current) inputRef.current.value = "";
        }
    };

    const handleStartUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
        uploadImage(e, setIsUploadingStart, startFileInputRef, onStartFrameChange || undefined, "start frame");

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) =>
        uploadImage(e, setIsUploading, fileInputRef, onEndFrameChange || undefined, "end frame");

    const renderUploadTile = (
        onClick: () => void,
        isLoading: boolean,
        icon: React.ReactNode,
        label: string
    ) => (
        <div
            className="relative flex-1 rounded-md border border-dashed bg-background/60 hover:bg-background/80 transition-colors flex flex-col items-center justify-center cursor-pointer group"
            onClick={onClick}
        >
            {isLoading ? (
                <Loader2 className="h-4 w-4 text-muted-foreground animate-spin mb-1" />
            ) : (
                <>
                    {icon}
                    <span className="text-[9px] text-muted-foreground">{label}</span>
                </>
            )}
        </div>
    );

    return (
        <div className="space-y-4">


            {/* Duration Slider */}
            <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="p-1 bg-primary/10 rounded-md">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                        </div>
                        <span className="text-sm font-medium">视频时长</span>
                    </div>
                    <span className="text-sm font-bold font-mono bg-muted px-2 py-0.5 rounded text-foreground">
                        {videoConfig?.duration || 5}s
                    </span>
                </div>
                <Slider
                    min={1}
                    max={120}
                    step={0.5}
                    value={[videoConfig?.duration || 5]}
                    onValueChange={(vals: number[]) => onVideoConfigChange?.("duration", vals[0])}
                    className="py-1.5"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground px-1">
                    <span>1s</span>
                    <span>30s</span>
                    <span>60s</span>
                    <span>90s</span>
                    <span>120s</span>
                </div>
                {/* Long-shot hint */}
                {(videoConfig?.duration || 5) >= 30 && (
                    <div className="flex items-start gap-2 p-2 bg-blue-50 dark:bg-blue-950/30 rounded-md border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                        <VideoIcon className="h-4 w-4 shrink-0 mt-0.5" />
                        <div className="text-xs">
                            <p className="font-medium">长分镜模式</p>
                            <p className="opacity-80">建议设置结束帧以增强视频连贯性。适合使用静止或缓慢推进/拉远的镜头运动。</p>
                        </div>
                    </div>
                )}
            </div>

            <Separator />

            {/* Keyframes (Start/End) */}
            <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                    <div className="h-1 w-1 rounded-full bg-primary/50" />
                    关键帧
                </h4>
                <div className="grid grid-cols-2 gap-3">
                    {/* Start Frame (Static) */}
                    <div className="space-y-1.5">
                        <span className="text-[10px] text-muted-foreground pl-1">起始帧 (当前画面)</span>
                        {panel.imageUrl ? (
                            <div
                                className="relative aspect-video rounded-md overflow-hidden border bg-muted cursor-pointer group"
                                onClick={() => onPreviewImageChange?.(null)}
                            >
                                <Image
                                    src={panel.imageUrl}
                                    alt="Start frame"
                                    fill
                                    className="object-cover"
                                />
                                <input
                                    type="file"
                                    ref={startFileInputRef}
                                    className="hidden"
                                    accept="image/*"
                                    onChange={handleStartUpload}
                                />
                                <button
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        startFileInputRef.current?.click();
                                    }}
                                    className="absolute bottom-1 left-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                                    title="上传新的起始帧"
                                >
                                    {isUploadingStart ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                        <Upload className="h-3 w-3" />
                                    )}
                                </button>
                                <button
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        onStartFrameChange?.(null);
                                    }}
                                    className="absolute top-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                                    title="删除起始帧"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            </div>
                        ) : (
                            <div className="relative aspect-video rounded-md border border-dashed bg-muted/40 overflow-hidden">
                                <div className="absolute inset-0 flex gap-1.5 p-1.5">
                                    <input
                                        type="file"
                                        ref={startFileInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleStartUpload}
                                    />
                                    {renderUploadTile(
                                        () => startFileInputRef.current?.click(),
                                        isUploadingStart,
                                        <Upload className="h-4 w-4 text-muted-foreground group-hover:text-primary mb-1" />,
                                        "上传起始帧"
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* End Frame (Editable) */}
                    <div className="space-y-1.5">
                        <span className="text-[10px] text-muted-foreground pl-1">结束帧 (可选)</span>
                        {!endFrameUrl ? (
                            <div className="relative aspect-video rounded-md border border-dashed bg-muted/40 overflow-hidden">
                                <div className="absolute inset-0 flex gap-1.5 p-1.5">
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleUpload}
                                    />
                                    {renderUploadTile(
                                        () => fileInputRef.current?.click(),
                                        isUploading,
                                        <Upload className="h-4 w-4 text-muted-foreground group-hover:text-primary mb-1" />,
                                        "上传"
                                    )}
                                    {renderUploadTile(
                                        () => {
                                            if (hasImage) onGenerateEndFrame?.();
                                        },
                                        !!isGeneratingEndFrame,
                                        <Wand2 className="h-4 w-4 text-muted-foreground group-hover:text-purple-500 mb-1" />,
                                        "智能生成"
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div
                                className="relative aspect-video rounded-md overflow-hidden border bg-muted group cursor-pointer"
                                onClick={() => onPreviewImageChange?.(endFrameUrl)}
                            >
                                <Image
                                    src={endFrameUrl}
                                    alt="End frame"
                                    fill
                                    className="object-cover"
                                />
                                <button
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        onEndFrameChange?.(null);
                                    }}
                                    className="absolute top-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                                {onInsertPanel && (
                                    <button
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            onInsertPanel(endFrameUrl);
                                        }}
                                        className="absolute bottom-1 right-1 p-1 bg-black/50 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/70 flex items-center gap-1 px-2"
                                        title="使用此帧作为下一个分镜的起始帧"
                                    >
                                        <span className="text-[9px]">延续</span>
                                        <ArrowRight className="h-3 w-3" />
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Warning for unsupported model */}
                {endFrameUrl && videoModel?.includes("pro-fast") && (
                    <div className="flex items-start gap-2 p-2 bg-amber-50 rounded-md border border-amber-200 text-amber-700 mt-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div className="text-xs">
                            <p className="font-medium">当前模型不支持结束帧</p>
                            <p className="opacity-90">Seedance Pro FAST 模型会忽略结束帧。如需使用，请切换到标准版 Pro 模型。</p>
                        </div>
                    </div>
                )}
            </div>

            <Separator />

            {/* Advanced Configs */}
            <Accordion type="multiple" defaultValue={["motion", "transition"]} className="space-y-1.5">
                <AccordionItem value="motion" className="border-none">
                    <AccordionTrigger className="hover:no-underline py-1.5">
                        <div className="flex items-center gap-1.5">
                            <div className="p-1 bg-blue-500/10 rounded-md">
                                <VideoIcon className="h-3.5 w-3.5 text-blue-500" />
                            </div>
                            <span className="text-sm font-medium">镜头运动</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="pt-1.5">
                        <div className="grid grid-cols-3 gap-2">
                            {CAMERA_MOTIONS.map((motion) => (
                                <button
                                    key={motion.value}
                                    onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                    className={cn(
                                        "flex flex-col items-center justify-center p-1.5 rounded-lg border transition-all gap-0.5",
                                        videoConfig?.cameraMotion === motion.value
                                            ? "bg-primary/5 border-primary text-primary"
                                            : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <span className="text-sm leading-none">{motion.icon}</span>
                                    <span className="text-[10px] font-medium">{motion.label}</span>
                                </button>
                            ))}
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="transition" className="border-none">
                    <AccordionTrigger className="hover:no-underline py-1.5">
                        <div className="flex items-center gap-1.5">
                            <div className="p-1 bg-green-500/10 rounded-md">
                                <Layers className="h-3.5 w-3.5 text-green-500" />
                            </div>
                            <span className="text-sm font-medium">转场效果</span>
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="pt-1.5">
                        <div className="grid grid-cols-4 gap-2">
                            {TRANSITIONS_CONFIG.map((trans) => (
                                <button
                                    key={trans.value}
                                    onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                    className={cn(
                                        "py-1 rounded-md text-[10px] font-medium transition-all border",
                                        videoConfig?.transitionType === trans.value
                                            ? "bg-primary/5 border-primary text-primary"
                                            : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {trans.label}
                                </button>
                            ))}
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>

            <Separator />

            {/* Model Audio Toggle */}
            <div className="flex items-center justify-between space-x-2">
                <div className="flex flex-col space-y-1">
                    <span className="text-sm font-medium leading-none">环境音效</span>
                    <span className="text-[10px] text-muted-foreground">
                        仅支持 Seedance 1.5 Pro 模型
                    </span>
                </div>
                <Switch
                    checked={videoConfig?.enableModelAudio || false}
                    onCheckedChange={(checked) => onVideoConfigChange?.("enableModelAudio", checked)}
                />
            </div>
        </div >
    );
}
