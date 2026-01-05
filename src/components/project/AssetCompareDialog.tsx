"use client";

import { useState, useEffect } from "react";
import { Button, useToast } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/Dialog";
import { Users, MapPin, Loader2, ArrowRight, ArrowLeft, Check, X, AlertCircle } from "lucide-react";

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
    projectId: string;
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
    projectId,
    assetType,
    assetId,
    assetName,
    seriesAssetId,
    seriesId,
    direction,
    onSyncComplete,
}: AssetCompareDialogProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [projectAsset, setProjectAsset] = useState<CharacterData | SceneData | null>(null);
    const [seriesAsset, setSeriesAsset] = useState<CharacterData | SceneData | null>(null);

    useEffect(() => {
        if (!open) return;

        async function fetchAssets() {
            setIsLoading(true);
            try {
                // Fetch project asset
                const projectRes = await fetch(`/api/projects/${projectId}`);
                if (!projectRes.ok) throw new Error("Failed to fetch project");
                const project = await projectRes.json();

                if (assetType === "character") {
                    const char = project.characters?.find((c: CharacterData) => c.id === assetId);
                    setProjectAsset(char || null);
                } else {
                    const scene = project.story?.scenes?.find((s: SceneData) => s.id === assetId);
                    setProjectAsset(scene || null);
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
    }, [open, projectId, assetId, assetType, seriesId, seriesAssetId, toast]);

    async function handleSync() {
        setIsSyncing(true);
        try {
            const endpoint = assetType === "character"
                ? `/api/projects/${projectId}/characters/${assetId}/sync-${direction}`
                : `/api/projects/${projectId}/scenes/${assetId}/sync-${direction}`;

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

    const sourceAsset = direction === "to-series" ? projectAsset : seriesAsset;
    const targetAsset = direction === "to-series" ? seriesAsset : projectAsset;

    function getDiffs() {
        if (!sourceAsset || !targetAsset) return [];
        return fields.filter(field => {
            const sourceVal = (sourceAsset as unknown as Record<string, unknown>)[field];
            const targetVal = (targetAsset as unknown as Record<string, unknown>)[field];
            // Compare JSON stringified values for objects
            const formatVal = (v: unknown) => typeof v === "object" ? JSON.stringify(v) : v;
            return formatVal(sourceVal) !== formatVal(targetVal);
        });
    }

    const diffs = getDiffs();

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {assetType === "character" ? <Users className="h-5 w-5" /> : <MapPin className="h-5 w-5" />}
                        {direction === "to-series" ? "推送到系列" : "从系列拉取"} - {assetName}
                    </DialogTitle>
                </DialogHeader>

                {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="flex-1 overflow-auto">
                        {/* Direction indicator */}
                        <div className="flex items-center justify-center gap-4 py-3 mb-4 border-b">
                            <div className={`px-3 py-1.5 rounded-lg text-sm font-medium ${direction === "to-series" ? "bg-blue-100 text-blue-700" : "bg-muted"}`}>
                                剧集资产
                            </div>
                            {direction === "to-series" ? (
                                <ArrowRight className="h-5 w-5 text-blue-600" />
                            ) : (
                                <ArrowLeft className="h-5 w-5 text-green-600" />
                            )}
                            <div className={`px-3 py-1.5 rounded-lg text-sm font-medium ${direction === "from-series" ? "bg-green-100 text-green-700" : "bg-muted"}`}>
                                系列资产
                            </div>
                        </div>

                        {/* Diff summary */}
                        {diffs.length === 0 ? (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 mb-4">
                                <Check className="h-4 w-4" />
                                <span className="text-sm">两者完全一致，无需同步</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 text-amber-700 mb-4">
                                <AlertCircle className="h-4 w-4" />
                                <span className="text-sm">发现 {diffs.length} 处差异</span>
                            </div>
                        )}

                        <p className="text-xs text-muted-foreground mb-3">
                            ✅ 同步包含文本属性和图片
                        </p>

                        {/* Comparison table */}
                        <div className="space-y-2">
                            {fields.map(field => {
                                const projectRaw = (projectAsset as unknown as Record<string, unknown>)?.[field];
                                const seriesRaw = (seriesAsset as unknown as Record<string, unknown>)?.[field];

                                // Format value - handle objects (like voiceConfig) properly
                                const formatValue = (val: unknown): string => {
                                    if (val === null || val === undefined) return "";
                                    if (typeof val === "object") return JSON.stringify(val);
                                    return String(val);
                                };

                                const projectVal = formatValue(projectRaw);
                                const seriesVal = formatValue(seriesRaw);
                                const isDiff = projectVal !== seriesVal;

                                return (
                                    <div key={field} className={`grid grid-cols-[100px_1fr_1fr] gap-2 p-2 rounded ${isDiff ? "bg-amber-50 dark:bg-amber-900/20" : ""}`}>
                                        <div className="text-xs font-medium text-muted-foreground flex items-start pt-0.5">
                                            {fieldLabels[field]}
                                            {isDiff && <span className="ml-1 text-amber-600">*</span>}
                                        </div>
                                        <div className={`text-xs break-words ${direction === "to-series" && isDiff ? "text-blue-700 font-medium" : ""}`}>
                                            {projectVal || <span className="text-muted-foreground italic">空</span>}
                                        </div>
                                        <div className={`text-xs break-words ${direction === "from-series" && isDiff ? "text-green-700 font-medium" : ""}`}>
                                            {seriesVal || <span className="text-muted-foreground italic">空</span>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <DialogFooter className="mt-4">
                    <Button variant="outline" onClick={onClose} disabled={isSyncing}>
                        取消
                    </Button>
                    <Button
                        onClick={handleSync}
                        disabled={isSyncing || isLoading || diffs.length === 0}
                        className={direction === "to-series" ? "bg-blue-600 hover:bg-blue-700" : "bg-green-600 hover:bg-green-700"}
                    >
                        {isSyncing ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                                同步中...
                            </>
                        ) : (
                            <>
                                {direction === "to-series" ? (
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
