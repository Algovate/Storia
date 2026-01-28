"use client";

import { useState, useEffect } from "react";
import { Laugh, Wand2, Lock, Unlock, Loader2, Palette, Settings2 } from "lucide-react";
import { ChipSelector, Separator, SwitchRow, Button, useToast, CompactSelect, Input, Textarea } from "@/components/ui";
import { StyleReferenceUploader, type StyleReferenceImage } from "@/components/shared/StyleReferenceUploader";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { SORA_STYLES } from "@/lib/video/soraStyles";
import type { StyleLocks } from "@/types/style";
import type { SeriesFormState } from "@/types/series";
import type { Series } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface SeriesStyleSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    series: Series | null;
    onRefreshSeries?: () => Promise<void>;
}

export function SeriesStyleSettings({ formState, updateField, seriesId, series, onRefreshSeries }: SeriesStyleSettingsProps) {
    const toast = useToast();
    const isVideoDisabled = formState.sandiaoMode; // sandiaoMode affects video options

    const [styleReferenceImages, setStyleReferenceImages] = useState<StyleReferenceImage[]>([]);
    const [isLoadingImages, setIsLoadingImages] = useState(true);
    const [isUploading, setIsUploading] = useState(false);

    // Check if user has selected use_reference preset
    const isUsingReferencePreset = formState.stylePreset === 'use_reference';
    const [styleLocks, setStyleLocks] = useState<StyleLocks>({
        lockedFields: [],
        allowEpisodeOverride: true,
        forceSyncToEpisodes: false,
    });
    const [isLoadingLocks, setIsLoadingLocks] = useState(true);
    const [isSavingLocks, setIsSavingLocks] = useState(false);

    // Load style reference images
    useEffect(() => {
        const loadImages = async () => {
            try {
                const res = await fetch(`/api/series/${seriesId}/style-reference/image`);
                if (!res.ok) throw new Error("Failed to load images");
                const data = await res.json();
                setStyleReferenceImages(data.images || []);
            } catch (err) {
                console.error("Failed to load style reference images:", err);
            } finally {
                setIsLoadingImages(false);
            }
        };
        loadImages();
    }, [seriesId]);

    // Load style locks
    useEffect(() => {
        const loadStyleLocks = async () => {
            try {
                const res = await fetch(`/api/series/${seriesId}/style-locks`);
                if (!res.ok) throw new Error("Failed to load style locks");
                const data = await res.json();
                setStyleLocks(data.styleLocks || {
                    lockedFields: [],
                    allowEpisodeOverride: true,
                    forceSyncToEpisodes: false,
                });
            } catch (err) {
                console.error("Failed to load style locks:", err);
            } finally {
                setIsLoadingLocks(false);
            }
        };
        loadStyleLocks();
    }, [seriesId]);

    const handleStyleLocksUpdate = async (updatedLocks: StyleLocks) => {
        setIsSavingLocks(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/style-locks`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updatedLocks),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "保存失败");
            }

            const result = await res.json();
            setStyleLocks(result.styleLocks);
            toast.success("风格锁定配置已保存");
            onRefreshSeries?.();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "保存失败");
        } finally {
            setIsSavingLocks(false);
        }
    };

    const handleSyncToAllEpisodes = async () => {
        if (!confirm("确定要将系列风格同步到所有剧集吗？这将更新所有剧集的风格设置。")) {
            return;
        }

        setIsSavingLocks(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/style-locks/sync-all`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ forceSync: false }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "同步失败");
            }

            const result = await res.json();
            toast.success(`已同步 ${result.synced} 个剧集，共更新 ${result.totalSyncedFields} 个字段`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "同步失败");
        } finally {
            setIsSavingLocks(false);
        }
    };

    const styleFields = [
        { key: "colorPalette", label: "调色板" },
        { key: "lightingStyle", label: "光照风格" },
        { key: "textureStyle", label: "纹理质感" },
        { key: "cinematicStyle", label: "拍摄风格" },
        { key: "toneGuideline", label: "色调指南" },
        { key: "globalNegativePrompt", label: "负向提示词" },
        { key: "styleDetail", label: "风格细节" },
        { key: "stylePreset", label: "风格预设" },
    ] as const;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
                <Settings2 className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">生产规范与风格</h3>
            </div>

            <div className="p-5 rounded-lg border bg-card/50 shadow-sm space-y-5">
                {/* Visual Style presets & Mode */}
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-4">
                        <ChipSelector
                            label="默认表现类型"
                            options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                            value={formState.representationType}
                            onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                            className="text-xs"
                        />

                        {formState.representationType && (
                            <ChipSelector
                                label="默认风格预设"
                                options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                                value={formState.stylePreset}
                                onChange={(v) => updateField("stylePreset", v)}
                                allowNull
                                className="text-xs"
                            />
                        )}
                    </div>

                    <div className="space-y-4">
                        <SwitchRow
                            icon={Laugh}
                            label="沙雕漫模式（长条 9–12 格）"
                            description="开启后，默认按长条节奏生成分镜（仅漫画生效）"
                            checked={formState.sandiaoMode}
                            onCheckedChange={(checked) => updateField("sandiaoMode", checked)}
                            size="sm"
                        />

                        <div className="grid grid-cols-2 gap-3">
                            <CompactSelect
                                label="拍摄风格"
                                value={formState.cinematicStyle || ''}
                                options={[
                                    { value: '', label: '默认' },
                                    { value: 'cinematic', label: '🎬 电影化' },
                                    { value: 'documentary', label: '📹 纪录片' },
                                    { value: 'music_video', label: '🎵 MV风格' },
                                    { value: 'vlog', label: '📱 Vlog' },
                                    { value: 'surveillance', label: '📷 监控' },
                                ]}
                                onChange={(v) => updateField("cinematicStyle", v || null)}
                            />

                            <CompactSelect
                                label="Sora 导演风格"
                                value={formState.soraGenerationStyle || ''}
                                options={[
                                    { value: '', label: 'AI 自动选择' },
                                    ...Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))
                                ]}
                                onChange={(v) => updateField("soraGenerationStyle", v || null)}
                            />
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                        <Wand2 className="h-3.5 w-3.5 text-primary" />
                        <label className="text-xs font-medium">风格细节 (Style Detail)</label>
                    </div>
                    <Textarea
                        placeholder="例如：noir lighting, gritty texture, cinematic composition..."
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="min-h-[60px] text-xs leading-relaxed"
                    />
                </div>

                <Separator className="bg-border/50" />

                {/* Technical Style Params - 3 col grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Palette className="h-3 w-3" />
                            调色板
                        </label>
                        <Input
                            placeholder="#FF6B6B, #FFC09F..."
                            value={formState.colorPalette}
                            onChange={(e) => updateField("colorPalette", e.target.value)}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">光照风格</label>
                        <Input
                            placeholder="soft warm lighting..."
                            value={formState.lightingStyle}
                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                            className="h-8 text-xs"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">纹理质感</label>
                        <Input
                            placeholder="grainy film texture..."
                            value={formState.textureStyle}
                            onChange={(e) => updateField("textureStyle", e.target.value)}
                            className="h-8 text-xs"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">全局负向提示词</label>
                        <Textarea
                            placeholder="text, watermark, blurry..."
                            value={formState.globalNegativePrompt}
                            onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                            className="min-h-[80px] text-xs leading-relaxed resize-none"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">文案语气指南</label>
                        <Textarea
                            placeholder="描述系列的整体语气风格..."
                            value={formState.toneGuideline}
                            onChange={(e) => updateField("toneGuideline", e.target.value)}
                            className="min-h-[80px] text-xs leading-relaxed resize-none"
                        />
                    </div>
                </div>
            </div>

            {/* Style Reference Images Section */}
            {isUsingReferencePreset && (
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold">风格参考图</h3>
                        <p className="text-[10px] text-muted-foreground">上传参考图用于统一生成风格</p>
                    </div>

                    <StyleReferenceUploader
                        images={styleReferenceImages}
                        isLoading={isLoadingImages}
                        isUploading={isUploading}
                        onUpload={async (file) => {
                            if (!file.type.startsWith("image/")) {
                                toast.error("请选择图片文件");
                                return;
                            }
                            const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
                            if (file.size > MAX_FILE_SIZE) {
                                toast.error("文件大小超过限制（最大 50 兆）");
                                return;
                            }

                            setIsUploading(true);
                            try {
                                const formDataToUpload = new FormData();
                                formDataToUpload.append("file", file);

                                const res = await fetch(`/api/series/${seriesId}/style-reference/image`, {
                                    method: "POST",
                                    body: formDataToUpload,
                                });

                                if (!res.ok) {
                                    const data = await res.json();
                                    throw new Error(data.error || "上传失败");
                                }

                                const result = await res.json();
                                setStyleReferenceImages(result.images || []);
                                toast.success("风格参考图上传成功");

                                if (result.images && result.images.length > 0 && formState.stylePreset && formState.stylePreset !== "use_reference") {
                                    updateField("stylePreset", null);
                                    toast.info("已自动清除风格预设");
                                }
                                onRefreshSeries?.();
                            } catch (err) {
                                toast.error("上传失败");
                            } finally {
                                setIsUploading(false);
                            }
                        }}
                        onDelete={async (index) => {
                            if (!confirm("确定要删除这张风格参考图吗？")) return;
                            try {
                                const image = styleReferenceImages[index];
                                const res = await fetch(`/api/series/${seriesId}/style-reference/image?imageUrl=${encodeURIComponent(image.imageUrl)}`, {
                                    method: "DELETE",
                                });
                                if (!res.ok) throw new Error("删除失败");
                                const result = await res.json();
                                setStyleReferenceImages(result.images || []);
                                toast.success("风格参考图已删除");
                                onRefreshSeries?.();
                            } catch (err) {
                                toast.error("删除失败");
                            }
                        }}
                    />
                </div>
            )}

            {/* Style Locks Configuration Section */}
            <div className="space-y-3">
                <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold text-foreground">风格锁定配置</h3>
                </div>

                <div className="p-4 rounded-lg border bg-card/50 shadow-sm space-y-4">
                    {isLoadingLocks ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-muted-foreground">锁定字段</label>
                                    <p className="text-[10px] text-muted-foreground">
                                        锁定的字段无需手动应用，将强制从系列配置继承
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                    {styleFields.map((field) => {
                                        const isLocked = styleLocks.lockedFields?.includes(field.key) ?? false;
                                        return (
                                            <label
                                                key={field.key}
                                                className={cn(
                                                    "flex items-center gap-2 p-2 rounded border cursor-pointer transition-all",
                                                    isLocked ? "bg-primary/5 border-primary/30" : "bg-background border-input hover:bg-accent/50"
                                                )}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isLocked}
                                                    onChange={(e) => {
                                                        const newLockedFields = e.target.checked
                                                            ? [...(styleLocks.lockedFields || []), field.key]
                                                            : (styleLocks.lockedFields || []).filter(f => f !== field.key);
                                                        handleStyleLocksUpdate({
                                                            ...styleLocks,
                                                            lockedFields: newLockedFields,
                                                        });
                                                    }}
                                                    className="sr-only"
                                                />
                                                <span className={cn("text-[10px] font-medium", isLocked && "text-primary")}>{field.label}</span>
                                                {isLocked && <Lock className="h-3 w-3 text-primary ml-auto" />}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            <Separator className="bg-border/50" />

                            <div className="grid md:grid-cols-2 gap-4">
                                <SwitchRow
                                    icon={styleLocks.allowEpisodeOverride ? Unlock : Lock}
                                    label="允许剧集覆盖未锁定字段"
                                    description="关闭后，即使字段未锁定，剧集也不可修改"
                                    checked={styleLocks.allowEpisodeOverride !== false}
                                    onCheckedChange={(checked) => {
                                        handleStyleLocksUpdate({
                                            ...styleLocks,
                                            allowEpisodeOverride: checked,
                                        });
                                    }}
                                    size="sm"
                                />

                                <SwitchRow
                                    icon={styleLocks.forceSyncToEpisodes ? Lock : Unlock}
                                    label="强制同步到所有剧集"
                                    description="开启后，系列风格更新将自动同步至所有剧集"
                                    checked={styleLocks.forceSyncToEpisodes ?? false}
                                    onCheckedChange={(checked) => {
                                        handleStyleLocksUpdate({
                                            ...styleLocks,
                                            forceSyncToEpisodes: checked,
                                        });
                                    }}
                                    size="sm"
                                />
                            </div>

                            <div className="flex items-center justify-end pt-2">
                                <Button
                                    onClick={handleSyncToAllEpisodes}
                                    disabled={isSavingLocks}
                                    variant="outline"
                                    size="sm"
                                    className="h-8 text-xs"
                                >
                                    {isSavingLocks ? (
                                        <>
                                            <Loader2 className="h-3 w-3 animate-spin mr-2" />
                                            同步中...
                                        </>
                                    ) : (
                                        <>
                                            <Lock className="h-3 w-3 mr-2" />
                                            立即同步到所有剧集
                                        </>
                                    )}
                                </Button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

