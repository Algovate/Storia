import { useState, useRef, useEffect } from "react";
import { Laugh, Wand2, Image as ImageIcon, Upload, X, Loader2, Lock, Unlock, ShieldCheck, Gauge, Monitor, Film, Clapperboard, Square, Sparkles } from "lucide-react";
import Image from "next/image";
import { ChipSelector, Separator, SwitchRow, Button, useToast, CompactSelect } from "@/components/ui";
import { StyleReferenceUploader, type StyleReferenceImage } from "@/components/shared/StyleReferenceUploader";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { SORA_STYLES } from "@/lib/video/soraStyles";
import type { StyleLocks } from "@/types/style";
import { parseStyleLocks } from "@/lib/style/styleLocks";

import type { SeriesFormState } from "@/types/series";
import {
    VIDEO_MODELS,
    TTS_MODELS,
    IMAGE_GEN_MODELS,
    IMAGE_RESOLUTIONS,
    IMAGE_EDIT_MODELS
} from "@/lib/config/constants";
import { DURATION_OPTIONS } from "@/lib/episode/formConfig";
import { useActiveModels } from "@/hooks/useActiveModels";
import { ProductionStrategySelector } from "@/components/common/ProductionStrategySelector";
import { SanitizationConfigPanel } from "@/components/common/SanitizationConfigPanel";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import type { Series } from "@/types/episode";

interface SeriesStyleSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    series: Series | null;
    onRefreshSeries?: () => Promise<void>;
}



export function SeriesStyleSettings({ formState, updateField, seriesId, series, onRefreshSeries }: SeriesStyleSettingsProps) {
    const toast = useToast();

    // Dynamic Model Loading
    const { models: activeImageGenModels } = useActiveModels("image");
    const { models: activeImageEditModels } = useActiveModels("image_edit");
    const { models: activeVideoModels } = useActiveModels("video");
    const { models: activeTTSModels } = useActiveModels("tts");

    const imageGenOptions = activeImageGenModels.length > 0
        ? activeImageGenModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_GEN_MODELS;

    const imageEditOptions = activeImageEditModels.length > 0
        ? activeImageEditModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_EDIT_MODELS;

    const videoOptions = activeVideoModels.length > 0
        ? activeVideoModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : VIDEO_MODELS;

    const ttsOptions = activeTTSModels.length > 0
        ? activeTTSModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : TTS_MODELS;

    const isVideoDisabled = formState.sandiaoMode;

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
        { key: "colorPalette", label: "调色板 (Color Palette)" },
        { key: "lightingStyle", label: "光照风格 (Lighting Style)" },
        { key: "textureStyle", label: "纹理质感 (Texture Style)" },
        { key: "cinematicStyle", label: "拍摄风格 (Cinematic Style)" },
        { key: "toneGuideline", label: "色调指南 (Tone Guideline)" },
        { key: "globalNegativePrompt", label: "全局负向提示词 (Negative Prompt)" },
        { key: "styleDetail", label: "风格细节 (Style Detail)" },
        { key: "stylePreset", label: "风格预设 (Style Preset)" },
    ] as const;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">生产规范与风格 (Style & Production)</h3>
                <p className="text-sm text-muted-foreground">定义系列的整体视觉基调、技术规格与模型策略</p>
            </div>

            {/* Production Strategy Section */}
            <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                    <ProductionStrategySelector
                        currentAspectRatio={formState.aspectRatio}
                        value={formState.productionStrategy}
                        onChange={(v) => updateField("productionStrategy", v)}
                        onApply={(specs) => {
                            updateField("imageResolution", specs.imageResolution);
                            if (specs.videoModel) updateField("videoModel", specs.videoModel);
                        }}
                    />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-4">
                    <SwitchRow
                        icon={Lock}
                        label="锁定优化策略"
                        description="所有剧集遵循同一套优化方案"
                        checked={formState.lockProductionStrategy}
                        onCheckedChange={(v) => updateField("lockProductionStrategy", v)}
                    />
                    <div className="mt-4 flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                        生产规范锁定后，剧集内的参数会自动继承并不可修改，避免工序漂移。
                    </div>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Clapperboard className="h-4 w-4" />
                        视觉生产规范
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像生成模型"
                                value={formState.imageGenModel}
                                options={imageGenOptions}
                                onChange={(v) => updateField("imageGenModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定图像模型"
                                description="所有剧集必须使用此模型"
                                checked={formState.lockImageGenModel}
                                onCheckedChange={(v) => updateField("lockImageGenModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像编辑模型"
                                value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                                options={imageEditOptions}
                                onChange={(v) => updateField("imageEditModel", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定编辑模型"
                                description="所有剧集的调整功能使用此模型"
                                checked={formState.lockImageEditModel}
                                onCheckedChange={(v) => updateField("lockImageEditModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="图像分辨率"
                                value={formState.imageResolution}
                                options={IMAGE_RESOLUTIONS}
                                onChange={(v) => updateField("imageResolution", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定分辨率"
                                description="所有剧集限制为此分辨率"
                                checked={formState.lockImageResolution}
                                onCheckedChange={(v) => updateField("lockImageResolution", v)}
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Film className="h-4 w-4" />
                        视频生产规范
                    </div>
                    <div className={`grid gap-4 ${isVideoDisabled ? "opacity-70" : ""}`}>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="视频生成模型"
                                value={formState.videoModel}
                                options={videoOptions}
                                onChange={(v) => updateField("videoModel", v)}
                                disabled={isVideoDisabled}
                            />
                            {isVideoDisabled && (
                                <div className="mt-2 rounded-lg border border-amber-200/70 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                                    沙雕漫模式默认不生成视频，关闭该模式后可配置视频模型。
                                </div>
                            )}
                            <SwitchRow
                                icon={Lock}
                                label="锁定视频模型"
                                description={isVideoDisabled ? "沙雕漫模式下不可修改" : "所有剧集必须使用此模型"}
                                checked={formState.lockVideoModel}
                                onCheckedChange={(v) => {
                                    if (isVideoDisabled) return;
                                    updateField("lockVideoModel", v);
                                }}
                                disabled={isVideoDisabled}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SwitchRow
                                icon={Square}
                                label="单片段模式"
                                description="强制单分镜输出单片段视频，减少分段拼接"
                                checked={formState.singleClipMode}
                                onCheckedChange={(v) => updateField("singleClipMode", v)}
                                disabled={isVideoDisabled}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定单片段模式"
                                description="强制所有剧集遵循此设置"
                                checked={formState.lockSingleClipMode}
                                onCheckedChange={(v) => updateField("lockSingleClipMode", v)}
                                disabled={isVideoDisabled}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Monitor className="h-4 w-4" />
                        输出规格
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="默认画面比例"
                                value={formState.aspectRatio || "16:9"}
                                options={[
                                    { value: "1:1", label: "1:1 (正方形)" },
                                    { value: "16:9", label: "16:9 (横屏)" },
                                    { value: "9:16", label: "9:16 (竖屏)" },
                                    { value: "4:3", label: "4:3 (标准)" },
                                    { value: "3:4", label: "3:4 (纵向)" },
                                ]}
                                onChange={(v) => updateField("aspectRatio", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定画面比例"
                                description="所有剧集强制使用此画面比例"
                                checked={formState.lockAspectRatio}
                                onCheckedChange={(v) => updateField("lockAspectRatio", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="默认目标时长"
                                value={String(formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration)}
                                options={DURATION_OPTIONS.map(opt => ({
                                    value: opt.value,
                                    label: `${opt.label} (${opt.sublabel})`,
                                    badge: opt.badge,
                                }))}
                                onChange={(v) => updateField("targetDuration", parseInt(v, 10))}
                            />
                            <div className="mt-1.5 text-xs text-slate-500">
                                当前设置: {formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration} 秒 ({((formState.targetDuration ?? EPISODE_DEFAULTS.targetDuration) / 60).toFixed(1)} 分钟)
                            </div>
                            <SwitchRow
                                icon={Lock}
                                label="锁定目标时长"
                                description="所有剧集强制使用此目标时长"
                                checked={formState.lockTargetDuration}
                                onCheckedChange={(v) => updateField("lockTargetDuration", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SwitchRow
                                icon={Gauge}
                                label="高保真模式"
                                description="启用 Nano Banana Pro 进行更严格的角色一致性控制"
                                checked={formState.highFidelityMode}
                                onCheckedChange={(v) => updateField("highFidelityMode", v)}
                            />
                            <SwitchRow
                                icon={Lock}
                                label="锁定高保真模式"
                                description="强制所有剧集开启或关闭此模式"
                                checked={formState.lockHighFidelityMode}
                                onCheckedChange={(v) => updateField("lockHighFidelityMode", v)}
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm">
                    <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Sparkles className="h-4 w-4" />
                        音频与合规
                    </div>
                    <div className="grid gap-4">
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <CompactSelect
                                label="默认 TTS 模型"
                                value={formState.ttsModel}
                                options={ttsOptions}
                                onChange={(v) => updateField("ttsModel", v)}
                            />
                        </div>
                        <div className="rounded-xl border border-slate-200/70 bg-white px-4 py-4">
                            <SanitizationConfigPanel
                                value={series?.sanitizationConfig ?? null}
                                onChange={async (config) => {
                                    try {
                                        const res = await fetch(`/api/series/${seriesId}`, {
                                            method: "PATCH",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({ sanitizationConfig: config }),
                                        });
                                        if (!res.ok) throw new Error("Failed to update sanitization config");
                                        toast.success("Sanitize 配置已保存");
                                        if (onRefreshSeries) {
                                            await onRefreshSeries();
                                        }
                                    } catch (error) {
                                        console.error("Failed to update sanitization config:", error);
                                        toast.error("保存配置失败");
                                    }
                                }}
                                globalConfig={{ enabled: false, min_length: 50, whitelist: { enabled: true } }}
                                level="series"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
                <ChipSelector
                    label="默认表现类型"
                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                    value={formState.representationType}
                    onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                    note="系列下所有新项目的默认设置"
                />

                {/* Dynamic Style Presets based on Type */}
                {formState.representationType && (
                    <ChipSelector
                        label="默认风格预设"
                        options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                        value={formState.stylePreset}
                        onChange={(v) => updateField("stylePreset", v)}
                        allowNull
                        note="选择该表现类型下的具体流派或使用参考图"
                    />
                )}

                <SwitchRow
                    icon={Laugh}
                    label="沙雕漫模式（长条 9–12 格）"
                    description="开启后，默认按长条节奏生成分镜（仅漫画生效）"
                    checked={formState.sandiaoMode}
                    onCheckedChange={(checked) => updateField("sandiaoMode", checked)}
                />

                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-primary" />
                        <label className="text-sm font-medium">风格细节 (Prompt Detail)</label>
                    </div>
                    <textarea
                        placeholder="例如：noir lighting, gritty texture, cinematic composition..."
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-sm leading-relaxed focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                    />
                </div>

                <ChipSelector
                    label="拍摄风格 (Cinematic Style)"
                    options={[
                        { value: '', label: '默认' },
                        { value: 'cinematic', label: '🎬 电影化' },
                        { value: 'documentary', label: '📹 纪录片' },
                        { value: 'music_video', label: '🎵 MV风格' },
                        { value: 'vlog', label: '📱 Vlog' },
                        { value: 'surveillance', label: '📷 监控' },
                    ]}
                    value={formState.cinematicStyle || ''}
                    onChange={(v) => updateField("cinematicStyle", v || null)}
                    allowNull
                    note="全局摄影语言，影响所有镜头的拍摄风格"
                />

                <ChipSelector
                    label="Sora 导演风格 (Sora Director Style)"
                    options={Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))}
                    value={formState.soraGenerationStyle || null}
                    onChange={(v) => updateField("soraGenerationStyle", v || null)}
                    allowNull
                    note="强制指定 Sora 生成视频时的导演风格，覆盖 AI 自动选择"
                />

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">调色板 (Color Palette)</label>
                        <input
                            type="text"
                            placeholder="#FF6B6B, #FFC09F..."
                            value={formState.colorPalette}
                            onChange={(e) => updateField("colorPalette", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">光照风格 (Lighting)</label>
                        <input
                            type="text"
                            placeholder="soft warm lighting..."
                            value={formState.lightingStyle}
                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">纹理质感 (Texture)</label>
                        <input
                            type="text"
                            placeholder="grainy film texture..."
                            value={formState.textureStyle}
                            onChange={(e) => updateField("textureStyle", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                </div>

                <div className="space-y-3 pt-2">
                    <label className="text-sm font-medium text-muted-foreground">全局负向提示词 (Negative Prompt)</label>
                    <textarea
                        placeholder="text, watermark, blurry..."
                        value={formState.globalNegativePrompt}
                        onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                        className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
                <div className="space-y-3 pt-2">
                    <label className="text-sm font-medium text-muted-foreground">文案语气指南 (Tone Guideline)</label>
                    <textarea
                        placeholder="描述系列的整体语气风格，如：温暖治愈、紧张刺激、幽默轻松..."
                        value={formState.toneGuideline}
                        onChange={(e) => updateField("toneGuideline", e.target.value)}
                        className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-y"
                    />
                </div>
            </div>

            {/* Style Reference Images Section - Only show when use_reference preset is selected */}
            {isUsingReferencePreset && (
                <div>
                    <div className="mb-4">
                        <h3 className="text-lg font-semibold">风格参考图</h3>
                        <p className="text-sm text-muted-foreground">上传参考图用于统一角色、场景、物品的生成风格（画风、线条、着色方式等）</p>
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

                            // Check file size (50MB limit)
                            const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
                            if (file.size > MAX_FILE_SIZE) {
                                toast.error(`文件大小超过限制 (max 50MB)`);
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

                                // Auto-clear conflicting stylePreset
                                if (result.images && result.images.length > 0 && formState.stylePreset && formState.stylePreset !== "use_reference") {
                                    updateField("stylePreset", null);
                                    toast.info("已自动清除风格预设（与参考图互斥）");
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
            <div>
                <div className="mb-4">
                    <h3 className="text-lg font-semibold">风格锁定配置</h3>
                    <p className="text-sm text-muted-foreground">锁定特定风格字段，强制所有剧集使用统一的系列风格</p>
                </div>

                <div className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
                    {isLoadingLocks ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <>
                            <div className="space-y-4">
                                <div className="flex items-center gap-2 mb-3">
                                    <Lock className="h-4 w-4 text-primary" />
                                    <label className="text-sm font-medium">锁定字段</label>
                                </div>
                                <p className="text-xs text-muted-foreground mb-3">
                                    选择要锁定的风格字段。锁定的字段将强制所有剧集使用系列级别的值，剧集无法覆盖。
                                </p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {styleFields.map((field) => {
                                        const isLocked = styleLocks.lockedFields?.includes(field.key) ?? false;
                                        return (
                                            <label
                                                key={field.key}
                                                className="flex items-center gap-2 p-3 rounded-lg border border-input bg-background/50 hover:bg-background cursor-pointer transition-colors"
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
                                                    className="rounded border-input"
                                                />
                                                <span className="text-sm">{field.label}</span>
                                                {isLocked && <Lock className="h-3.5 w-3.5 text-primary ml-auto" />}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            <Separator />

                            <SwitchRow
                                icon={styleLocks.allowEpisodeOverride ? Unlock : Lock}
                                label="允许剧集覆盖未锁定字段"
                                description="关闭后，所有风格字段都将使用系列值，剧集无法覆盖任何字段"
                                checked={styleLocks.allowEpisodeOverride !== false}
                                onCheckedChange={(checked) => {
                                    handleStyleLocksUpdate({
                                        ...styleLocks,
                                        allowEpisodeOverride: checked,
                                    });
                                }}
                            />

                            <SwitchRow
                                icon={styleLocks.forceSyncToEpisodes ? Lock : Unlock}
                                label="强制同步到所有剧集"
                                description="开启后，当系列风格更新时，会自动同步到所有剧集（仅同步锁定的字段）"
                                checked={styleLocks.forceSyncToEpisodes ?? false}
                                onCheckedChange={(checked) => {
                                    handleStyleLocksUpdate({
                                        ...styleLocks,
                                        forceSyncToEpisodes: checked,
                                    });
                                }}
                            />

                            <Separator />

                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">批量同步</p>
                                    <p className="text-xs text-muted-foreground">
                                        立即将系列风格同步到所有剧集
                                    </p>
                                </div>
                                <Button
                                    onClick={handleSyncToAllEpisodes}
                                    disabled={isSavingLocks}
                                    variant="outline"
                                    className="flex items-center gap-2"
                                >
                                    {isSavingLocks ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            同步中...
                                        </>
                                    ) : (
                                        <>
                                            <Lock className="h-4 w-4" />
                                            同步到所有剧集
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
