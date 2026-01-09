"use client";

import { useState, useEffect } from "react";
import { Button, useToast } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/Dialog";
import { Users, MapPin, Loader2, ArrowRight, ArrowLeft, Check, X, AlertCircle, ArrowRightLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface CharacterData {
    id: string;
    name: string;
    description?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    colors?: string | null;
    personality?: string | null;
    gender?: string | null;
    ageRange?: string | null;
    profession?: string | null;
    storyRole?: string | null;
    background?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
}

interface SceneData {
    id: string;
    name?: string | null;
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
}

interface AssetCompareDialogProps {
    open: boolean;
    onClose: () => void;
    episodeId: string;
    assetType: "character" | "scene";
    assetId: string;
    assetName: string;
    seriesAssetId: string;
    seriesId: string;
    direction: "to-series" | "from-series";
    onSyncComplete: () => void;
}

const CHAR_FIELD_LABELS: Record<string, string> = {
    name: "名称",
    description: "描述",
    appearance: "外观",
    clothing: "服装",
    colors: "配色",
    personality: "性格",
    gender: "性别",
    ageRange: "年龄",
    profession: "职业",
    storyRole: "角色定位",
    background: "背景故事",
    voiceConfig: "语音配置",
};

const SCENE_FIELD_LABELS: Record<string, string> = {
    name: "名称",
    description: "描述",
    setting: "场景设定",
    mood: "氛围",
};

export function AssetCompareDialog({
    open,
    onClose,
    episodeId,
    assetType,
    assetId,
    assetName,
    seriesAssetId,
    seriesId,
    direction: initialDirection,
    onSyncComplete,
}: AssetCompareDialogProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [episodeAsset, setEpisodeAsset] = useState<CharacterData | SceneData | null>(null);
    const [seriesAsset, setSeriesAsset] = useState<CharacterData | SceneData | null>(null);

    // Local state for direction, initialized from prop but mutable
    const [currentDirection, setCurrentDirection] = useState<"to-series" | "from-series">(initialDirection);

    // Reset direction when dialog opens
    useEffect(() => {
        if (open) setCurrentDirection(initialDirection);
    }, [open, initialDirection]);

    useEffect(() => {
        if (!open) return;

        async function fetchAssets() {
            setIsLoading(true);
            try {
                // Fetch episode asset
                const episodeRes = await fetch(`/api/episodes/${episodeId}`);
                if (!episodeRes.ok) throw new Error("Failed to fetch episode");
                const episode = await episodeRes.json();

                if (assetType === "character") {
                    const char = episode.characters?.find((c: any) => c.id === assetId);
                    if (char) {
                        // Select display image: Priority to confirmed portrait > sheet > first available
                        const displayImage =
                            char.referenceImages?.find((img: any) => img.isConfirmed && img.imageType === "portrait") ||
                            char.referenceImages?.find((img: any) => img.isConfirmed && img.imageType === "sheet") ||
                            char.referenceImages?.[0];

                        setEpisodeAsset({
                            ...char,
                            imageUrl: displayImage?.imageUrl || char.imageUrl,
                            thumbnailUrl: displayImage?.thumbnailUrl || char.thumbnailUrl
                        });
                    }
                } else {
                    const scene = episode.story?.scenes?.find((s: any) => s.id === assetId);
                    if (scene) {
                        setEpisodeAsset({
                            ...scene,
                            imageUrl: scene.referenceImage?.imageUrl || scene.imageUrl,
                            thumbnailUrl: scene.referenceImage?.thumbnailUrl || scene.thumbnailUrl
                        });
                    }
                }

                // Fetch series asset
                const seriesEndpoint = assetType === "character"
                    ? `/api/series/${seriesId}/characters/${seriesAssetId}`
                    : `/api/series/${seriesId}/locations/${seriesAssetId}`;
                const seriesRes = await fetch(seriesEndpoint);
                if (seriesRes.ok) {
                    setSeriesAsset(await seriesRes.json());
                }
            } catch (error) {
                console.error("Failed to fetch assets:", error);
                toast.error("加载资产数据失败");
            } finally {
                setIsLoading(false);
            }
        }

        fetchAssets();
    }, [open, episodeId, assetId, assetType, seriesId, seriesAssetId, toast]);

    async function handleSync() {
        setIsSyncing(true);
        try {
            const endpoint = assetType === "character"
                ? `/api/episodes/${episodeId}/characters/${assetId}/sync-${currentDirection}`
                : `/api/episodes/${episodeId}/scenes/${assetId}/sync-${currentDirection}`;

            const res = await fetch(endpoint, { method: "POST" });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "同步失败");
            }

            toast.success(`"${assetName}" 同步成功`);
            onSyncComplete();
            onClose();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "同步失败");
        } finally {
            setIsSyncing(false);
        }
    }

    const fieldLabels = assetType === "character" ? CHAR_FIELD_LABELS : SCENE_FIELD_LABELS;
    const fields = Object.keys(fieldLabels);

    const sourceAsset = currentDirection === "to-series" ? episodeAsset : seriesAsset;
    const targetAsset = currentDirection === "to-series" ? seriesAsset : episodeAsset;

    function getDiffs() {
        if (!sourceAsset || !targetAsset) return [];

        const textDiffs = fields.filter(field => {
            const sourceVal = (sourceAsset as unknown as Record<string, unknown>)[field];
            const targetVal = (targetAsset as unknown as Record<string, unknown>)[field];
            // Compare JSON stringified values for objects
            const formatVal = (v: unknown) => typeof v === "object" ? JSON.stringify(v) : v;
            return formatVal(sourceVal) !== formatVal(targetVal);
        });

        const imageDiff = (sourceAsset.imageUrl || sourceAsset.thumbnailUrl) !== (targetAsset.imageUrl || targetAsset.thumbnailUrl);

        return imageDiff ? [...textDiffs, "imageUrl"] : textDiffs;
    }

    const diffs = getDiffs();

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()} className="max-w-7xl">
            <DialogContent className="max-h-[90vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <div className="flex items-center justify-between pr-8">
                        <DialogTitle className="flex items-center gap-2">
                            {assetType === "character" ? <Users className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}
                            <span>{currentDirection === "to-series" ? "推送到系列" : "从系列拉取"} - {assetName}</span>
                        </DialogTitle>
                    </div>
                </DialogHeader>

                {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="flex-1 overflow-auto p-1">
                        {/* Direction Toggle */}
                        <div className="flex items-center justify-center mb-6">
                            <div className="flex items-center bg-muted/50 p-1 rounded-xl border border-border/50">
                                <button
                                    onClick={() => setCurrentDirection("to-series")}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                        currentDirection === "to-series"
                                            ? "bg-blue-100 text-blue-700 shadow-sm"
                                            : "text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <span>剧集资产</span>
                                    <ArrowRight className={cn("h-4 w-4", currentDirection === "to-series" && "text-blue-600")} />
                                    <span>系列资产</span>
                                </button>

                                <div className="w-px h-4 bg-border mx-1" />

                                <button
                                    onClick={() => setCurrentDirection("from-series")}
                                    className={cn(
                                        "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                                        currentDirection === "from-series"
                                            ? "bg-green-100 text-green-700 shadow-sm"
                                            : "text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <span>剧集资产</span>
                                    <ArrowLeft className={cn("h-4 w-4", currentDirection === "from-series" && "text-green-600")} />
                                    <span>系列资产</span>
                                </button>
                            </div>
                        </div>

                        {/* Image Comparison */}
                        <div className="grid grid-cols-2 gap-6 mb-8 px-4">
                            {/* Source Image */}
                            <div className="space-y-2 flex flex-col items-center">
                                <div className="text-xs font-medium text-muted-foreground text-center">
                                    {currentDirection === "to-series" ? (
                                        <span className="text-blue-600 font-semibold">当前剧集 (源)</span>
                                    ) : (
                                        <span className="text-green-600 font-semibold">系列资产 (源)</span>
                                    )}
                                </div>
                                <div className="h-64 w-64 relative rounded-lg border bg-muted/30 overflow-hidden flex-shrink-0">
                                    {sourceAsset?.imageUrl || sourceAsset?.thumbnailUrl ? (
                                        <img
                                            src={sourceAsset.imageUrl || sourceAsset.thumbnailUrl || ""}
                                            alt="Source"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                                            {assetType === "character" ? <Users className="h-12 w-12" /> : <MapPin className="h-12 w-12" />}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Target Image */}
                            <div className="space-y-2 flex flex-col items-center">
                                <div className="text-xs font-medium text-muted-foreground text-center">
                                    {currentDirection === "to-series" ? (
                                        <span className="text-muted-foreground">系列资产 (目标)</span>
                                    ) : (
                                        <span className="text-muted-foreground">当前剧集 (目标)</span>
                                    )}
                                </div>
                                <div className="h-64 w-64 relative rounded-lg border bg-muted/30 overflow-hidden flex-shrink-0">
                                    {targetAsset?.imageUrl || targetAsset?.thumbnailUrl ? (
                                        <img
                                            src={targetAsset.imageUrl || targetAsset.thumbnailUrl || ""}
                                            alt="Target"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                                            {assetType === "character" ? <Users className="h-12 w-12" /> : <MapPin className="h-12 w-12" />}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Diff summary and Details */}
                        {diffs.length === 0 ? (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 mb-4 mx-1">
                                <Check className="h-4 w-4" />
                                <span className="text-sm">两者完全一致，无需同步</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 text-amber-700 mb-4 mx-1">
                                <AlertCircle className="h-4 w-4" />
                                <span className="text-sm">发现 {diffs.length} 处文本差异</span>
                            </div>
                        )}

                        <p className="text-xs text-muted-foreground mb-3 px-1">
                            ✅ 同步包含文本属性和图片
                        </p>

                        {/* Comparison table */}
                        <div className="space-y-2 px-1">
                            {fields.map(field => {
                                const episodeRaw = (episodeAsset as unknown as Record<string, unknown>)?.[field];
                                const seriesRaw = (seriesAsset as unknown as Record<string, unknown>)?.[field];

                                // Format value - handle objects (like voiceConfig) properly
                                const formatValue = (val: unknown, key: string): string => {
                                    if (val === null || val === undefined) return "";

                                    if (key === "voiceConfig" && typeof val === "object") {
                                        const vc = val as any;
                                        const parts = [];
                                        if (vc.voiceId) parts.push(`音色ID: ${vc.voiceId}`);

                                        const timbreMap: Record<string, string> = { light: "轻柔", thick: "厚重" };
                                        if (vc.timbre) parts.push(`音质: ${timbreMap[vc.timbre] || vc.timbre}`);

                                        const speedMap: Record<string, string> = { slow: "慢", normal: "正常", fast: "快" };
                                        if (vc.speed) parts.push(`语速: ${speedMap[vc.speed] || vc.speed}`);

                                        if (vc.emotionVariation !== undefined) parts.push(`情绪变化: ${vc.emotionVariation ? "支持" : "不支持"}`);
                                        if (vc.speechHabits) parts.push(`说话习惯: ${vc.speechHabits}`);

                                        return parts.join(" | ");
                                    }

                                    if (typeof val === "object") return JSON.stringify(val);
                                    return String(val);
                                };

                                const episodeVal = formatValue(episodeRaw, field);
                                const seriesVal = formatValue(seriesRaw, field);
                                const isDiff = episodeVal !== seriesVal;

                                return (
                                    <div key={field} className={cn(
                                        "grid grid-cols-[80px_1fr_1fr] gap-4 p-3 rounded-lg text-sm transition-colors",
                                        isDiff ? "bg-amber-50/50 dark:bg-amber-900/10 border border-amber-100/50" : "border border-transparent"
                                    )}>
                                        <div className="font-medium text-muted-foreground pt-0.5">
                                            {fieldLabels[field]}
                                            {isDiff && <span className="ml-1 text-amber-600">*</span>}
                                        </div>
                                        <div className={cn(
                                            "break-words",
                                            currentDirection === "to-series" && isDiff && "text-blue-700 font-medium",
                                            currentDirection === "from-series" && isDiff && "text-muted-foreground line-through decoration-muted-foreground/50"
                                        )}>
                                            {episodeVal || <span className="text-muted-foreground/50 italic">空</span>}
                                        </div>
                                        <div className={cn(
                                            "break-words",
                                            currentDirection === "from-series" && isDiff && "text-green-700 font-medium",
                                            currentDirection === "to-series" && isDiff && "text-muted-foreground line-through decoration-muted-foreground/50"
                                        )}>
                                            {seriesVal || <span className="text-muted-foreground/50 italic">空</span>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <DialogFooter className="mt-4 pt-4 border-t">
                    <Button variant="outline" onClick={onClose} disabled={isSyncing}>
                        取消
                    </Button>
                    <Button
                        onClick={handleSync}
                        disabled={isSyncing || isLoading || diffs.length === 0}
                        className={currentDirection === "to-series" ? "bg-blue-600 hover:bg-blue-700" : "bg-green-600 hover:bg-green-700"}
                    >
                        {isSyncing ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                                同步中...
                            </>
                        ) : (
                            <>
                                {currentDirection === "to-series" ? (
                                    <>
                                        <ArrowRight className="h-4 w-4 mr-1.5" />
                                        确认推送
                                    </>
                                ) : (
                                    <>
                                        <ArrowLeft className="h-4 w-4 mr-1.5" />
                                        确认拉取
                                    </>
                                )}
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
